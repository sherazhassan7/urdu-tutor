"use client";

import { useEffect, useRef, useState } from "react";
// `import type` is erased at build time — zod stays out of the client bundle.
import type { TutorResponse } from "@/lib/schema";
import BidiText from "./BidiText";
import Diagram from "@/components/Diagram";
import Quiz, { QUIZ_CHAPTER } from "./Quiz";

type Message = {
  id: string;
  sender: "student" | "tutor";
  text: string;
  // The question the student must answer — rendered emphasised below the
  // explanation, and joined with it when sent back as history.
  checkQuestion?: string;
  // The TTS text — /api/speak takes this, never display.
  speech?: string;
  // Error bubbles are shown but never sent back as conversation history.
  isError?: boolean;
  // The interactions row id for this turn (X-Interaction-Id response
  // header) — used to mark audio_played=true when the student presses play.
  interactionId?: string;
};

const GREETING = "السلام علیکم! بتاؤ، آج کیا سیکھنا ہے؟";
const RETRY_MESSAGE =
  "معاف کرنا، ابھی جواب نہیں آ سکا۔ نیٹ ورک چیک کر کے دوبارہ پوچھو۔";

function newId(): string {
  return typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function getSessionId(): string {
  const KEY = "session_id";
  let id = localStorage.getItem(KEY);
  if (!id) {
    id = newId();
    localStorage.setItem(KEY, id);
  }
  return id;
}

// Best-effort — a dropped beacon must never surface to the student or
// block playback.
function logAudioPlayed(interactionId: string) {
  fetch("/api/log-audio-played", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ interactionId }),
  }).catch(() => {});
}

const PRE_QUIZ_KEY = `quiz_pre_taken_${QUIZ_CHAPTER}`;

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    { id: "greeting", sender: "tutor", text: GREETING },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  // Maths turns can't stream (they're verified before anything shows) and are
  // the slow path. The server sends an immediate "ack" so we can show a
  // specific "working it out" line instead of the generic dots.
  const [mathWorking, setMathWorking] = useState(false);
  const [audioLoadingId, setAudioLoadingId] = useState<string | null>(null);
  // null = normal chat. Pre-quiz shows once per chapter, before any
  // tutoring; post-quiz is reachable any time via the header button —
  // SPEC section 6 wants a baseline before retrofitting is impossible, and
  // detecting "chapter finished" automatically is unscoped, so this is a
  // manual trigger rather than an inferred one.
  const [quizPhase, setQuizPhase] = useState<"pre" | "post" | null>(null);
  // Pinned diagram (SPEC 4 / task 6): the most recent turn that named a
  // non-empty diagram_id. Pinned above the scroll area so it stays visible
  // when the explaining turn scrolls off — the model leaves diagram_id
  // empty on follow-ups precisely because it assumes the diagram is still
  // on screen, which is only true because of this panel.
  const [pinnedDiagram, setPinnedDiagram] = useState<{
    id: string;
    highlight: string[];
  } | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  // concept_tag of the last tutor turn — the server uses it to classify
  // digit-free answers mid-maths-thread as maths turns.
  const lastConceptTag = useRef<string | undefined>(undefined);
  // Fetched audio, keyed by message id — replaying costs nothing.
  const audioUrls = useRef<Map<string, string>>(new Map());
  const currentAudio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, loading]);

  useEffect(() => {
    if (!localStorage.getItem(PRE_QUIZ_KEY)) setQuizPhase("pre");
  }, []);

  // Completing OR dismissing the pre-quiz writes the flag, so it doesn't
  // reappear on the next load. (Diagnosed: the gate + persistence were
  // always correct — the pre-quiz kept returning only because completing
  // all 5 questions was the ONLY way to set the flag, and a student who
  // reloaded to escape never set it. Dismissal is the missing path.)
  // The post-quiz isn't gated, so its close/dismiss just hides it.
  function dismissQuiz() {
    if (quizPhase === "pre") localStorage.setItem(PRE_QUIZ_KEY, "1");
    setQuizPhase(null);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    const studentMessage: Message = { id: newId(), sender: "student", text };
    const withStudent = [...messages, studentMessage];
    setMessages(withStudent);
    setInput("");
    setLoading(true);

    // The API requires the first turn to be a user turn, so history starts at
    // the student's first message (drops the greeting) and skips error bubbles.
    const firstStudentIdx = withStudent.findIndex(
      (m) => m.sender === "student",
    );
    // Tutor turns include the check_question — without it the model can't
    // see the question it asked, and the student's answer looks unprompted.
    const history = withStudent
      .slice(firstStudentIdx, -1)
      .filter((m) => !m.isError)
      .map((m) => ({
        role: m.sender === "student" ? ("user" as const) : ("assistant" as const),
        content:
          m.sender === "tutor" && m.checkQuestion
            ? `${m.text}\n${m.checkQuestion}`
            : m.text,
      }));

    // The tutor bubble is created on the first streamed delta (or the final
    // event for a maths turn) and mutated in place as more text arrives.
    let tutorId: string | null = null;
    let streamed = "";
    const applyFinal = (data: TutorResponse, interactionId?: string) => {
      lastConceptTag.current = data.concept_tag;
      // Update the pinned panel only when this turn names a diagram. On a
      // follow-up with an empty diagram_id the previous diagram stays pinned.
      if (data.diagram_id) {
        setPinnedDiagram({ id: data.diagram_id, highlight: data.highlight });
      }
      const finalFields = {
        text: data.display,
        checkQuestion: data.check_question,
        speech: data.speech,
        interactionId,
      };
      if (tutorId) {
        const id = tutorId;
        setMessages((prev) =>
          prev.map((m) => (m.id === id ? { ...m, ...finalFields } : m)),
        );
      } else {
        setMessages((prev) => [
          ...prev,
          { id: newId(), sender: "tutor", ...finalFields },
        ]);
      }
    };

    try {
      const res = await fetch("/api/explain", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          message: text,
          sessionId: getSessionId(),
          history,
          prevConceptTag: lastConceptTag.current,
        }),
      });
      if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let done = false;
      while (!done) {
        const chunk = await reader.read();
        done = chunk.done;
        if (chunk.value) buf += decoder.decode(chunk.value, { stream: true });
        let nl: number;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl);
          buf = buf.slice(nl + 1);
          if (!line.trim()) continue;
          let ev: {
            t: string;
            v?: string;
            data?: TutorResponse;
            interactionId?: string | null;
          };
          try {
            ev = JSON.parse(line);
          } catch {
            continue;
          }
          if (ev.t === "ack") {
            setMathWorking(true);
          } else if (ev.t === "delta" && ev.v) {
            streamed += ev.v;
            if (!tutorId) {
              tutorId = newId();
              const id = tutorId;
              setMessages((prev) => [
                ...prev,
                { id, sender: "tutor", text: "" },
              ]);
              setLoading(false);
            }
            const id = tutorId;
            const t = streamed;
            setMessages((prev) =>
              prev.map((m) => (m.id === id ? { ...m, text: t } : m)),
            );
          } else if (ev.t === "final" && ev.data) {
            applyFinal(ev.data, ev.interactionId ?? undefined);
            setLoading(false);
            setMathWorking(false);
          }
        }
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { id: newId(), sender: "tutor", text: RETRY_MESSAGE, isError: true },
      ]);
    } finally {
      setLoading(false);
      setMathWorking(false);
    }
  }

  async function handlePlay(message: Message) {
    if (!message.speech || audioLoadingId) return;

    currentAudio.current?.pause();

    let url = audioUrls.current.get(message.id);
    if (!url) {
      setAudioLoadingId(message.id);
      try {
        const res = await fetch("/api/speak", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ text: message.speech }),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        url = URL.createObjectURL(await res.blob());
        audioUrls.current.set(message.id, url);
        if (message.interactionId) logAudioPlayed(message.interactionId);
      } catch {
        return; // silent — the text is already on screen
      } finally {
        setAudioLoadingId(null);
      }
    }

    const audio = new Audio(url);
    currentAudio.current = audio;
    void audio.play();
  }

  if (quizPhase) {
    return (
      <Quiz
        phase={quizPhase}
        sessionId={getSessionId()}
        onComplete={dismissQuiz}
        onDismiss={dismissQuiz}
      />
    );
  }

  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-white dark:bg-neutral-950">
      <header className="relative shrink-0 border-b border-neutral-200 p-4 text-center dark:border-neutral-800">
        <h1 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          اردو ٹیوٹر
        </h1>
        <button
          type="button"
          onClick={() => setQuizPhase("post")}
          className="absolute inset-y-0 left-3 flex items-center px-2 text-sm text-blue-600 dark:text-blue-400"
        >
          کوئز
        </button>
      </header>

      {pinnedDiagram && (
        <div className="shrink-0 border-b border-neutral-200 bg-neutral-50 p-2 dark:border-neutral-800 dark:bg-neutral-900">
          <Diagram
            diagramId={pinnedDiagram.id}
            highlight={pinnedDiagram.highlight}
          />
        </div>
      )}

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-3">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${
                message.sender === "student" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                dir="rtl"
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-base leading-relaxed ${
                  message.sender === "student"
                    ? "bg-blue-600 text-white"
                    : "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100"
                }`}
              >
                <p className="whitespace-pre-line">
                  {message.sender === "tutor" ? (
                    <BidiText text={message.text} />
                  ) : (
                    message.text
                  )}
                </p>
                {message.checkQuestion && (
                  <p className="mt-2 border-t border-neutral-300 pt-2 font-semibold text-blue-700 dark:border-neutral-600 dark:text-blue-400">
                    <BidiText text={message.checkQuestion} />
                  </p>
                )}
                {message.speech && (
                  <button
                    type="button"
                    onClick={() => handlePlay(message)}
                    disabled={audioLoadingId !== null}
                    aria-label="سنیں"
                    className="mt-1 flex h-11 w-11 items-center justify-center rounded-full text-blue-600 disabled:opacity-60 dark:text-blue-400"
                  >
                    {audioLoadingId === message.id ? (
                      <span className="animate-pulse text-lg" aria-hidden="true">
                        ●
                      </span>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="currentColor"
                        className="h-6 w-6"
                        aria-hidden="true"
                      >
                        <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
                      </svg>
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex justify-start">
              <p
                dir="rtl"
                className="rounded-2xl bg-neutral-100 px-4 py-3 text-base text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400"
              >
                {mathWorking ? (
                  <span className="animate-pulse">
                    سوال مل گیا، حل نکال کر جانچ رہا ہوں…
                  </span>
                ) : (
                  <span className="animate-pulse">۔ ۔ ۔</span>
                )}
              </p>
            </div>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex shrink-0 items-center gap-2 border-t border-neutral-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-neutral-800"
      >
        <input
          type="text"
          dir="rtl"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          disabled={loading}
          placeholder="اپنا سوال یہاں لکھیں..."
          className="h-11 flex-1 rounded-full border border-neutral-300 px-4 text-base text-neutral-900 outline-none focus:border-blue-600 disabled:opacity-60 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
        />
        <button
          type="submit"
          disabled={loading}
          aria-label="بھیجیں"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white disabled:opacity-60"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
            className="h-5 w-5 -rotate-90"
            aria-hidden="true"
          >
            <path d="M2.94 2.94a1.5 1.5 0 0 1 1.63-.33l16.5 6.5a1.5 1.5 0 0 1 0 2.78l-16.5 6.5a1.5 1.5 0 0 1-2-1.83L4.3 12 2.57 4.77a1.5 1.5 0 0 1 .37-1.83Z" />
          </svg>
        </button>
      </form>
    </div>
  );
}
