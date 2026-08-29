"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
// `import type` is erased at build time — zod stays out of the client bundle.
import type { TutorResponse } from "@/lib/schema";
import BidiText from "./BidiText";
import InlineDiagram from "@/components/InlineDiagram";
import Diagram from "@/components/Diagram";
import AppMark from "@/components/AppMark";
import Wordmark from "@/components/Wordmark";
import TruckBand from "@/components/TruckBands";
import Quiz, { QUIZ_CHAPTER } from "./Quiz";
import TopicBrowser from "@/components/TopicBrowser";
import LearnedView from "@/components/LearnedView";
import PracticeQuiz from "@/components/PracticeQuiz";
import { recordLearned } from "@/lib/learned";
import { followUpsFor } from "@/lib/followups";
import { bankById, bankForConcept } from "@/lib/practice";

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
  // On error bubbles: the student text to resend when retry is tapped.
  retryText?: string;
  // The interactions row id for this turn — used to mark audio_played=true
  // when the student presses play.
  interactionId?: string;
  // The diagram this message illustrates with (response contract
  // diagram_id + highlight). Rendered inline, under the message text.
  diagram?: { id: string; highlight: string[] };
  // Arrived during THIS session (not restored): renders a visually-hidden
  // copy that the role="log" region announces once. Never persisted.
  live?: boolean;
};

// The greeting renders as heading + subline on the empty state and as one
// tutor bubble in an ongoing conversation — same approved string, one source.
const GREETING_HEAD = "السلام علیکم!";
const GREETING_SUB = "بتاؤ، آج کیا سیکھنا ہے؟";
const GREETING = `${GREETING_HEAD} ${GREETING_SUB}`;
// Error taxonomy — a different message and suggested action per failure
// class. NETWORK keeps the already-reviewed line; SERVER and RATE_LIMIT are
// proposal-A strings pending native review.
const NETWORK_MESSAGE =
  "معاف کرنا، ابھی جواب نہیں آ سکا۔ نیٹ ورک چیک کر کے دوبارہ کوشش کرو۔";
const SERVER_MESSAGE =
  "معاف کرنا، میری طرف سے گڑبڑ ہو گئی۔ ذرا رک کر دوبارہ کوشش کرو۔";
const RATE_MESSAGE =
  "ذرا آہستہ — ایک منٹ رک کر دوبارہ پوچھو۔";
// Slow-connection feedback: after 15s the loading line acknowledges the
// wait — 45s of unchanging dots reads as broken. Proposal A, pending review.
const SLOW_MESSAGE = "تھوڑا وقت لگ رہا ہے…";
// Queued-message status (also the offline banner's short line) — an
// approved string, reused as the screen-reader text on the queued bubble.
const QUEUED_MESSAGE = "انٹرنیٹ نہیں چل رہا — واپس آتے ہی بھیج دوں گا";
// Slots wired but EMPTY until native review approves the strings (standing
// rule: no unreviewed Urdu ships). Proposals are in the harden report:
//   COPIED_STATUS       → «کاپی ہو گیا»
//   AUDIO_FAILED_MESSAGE → «آواز ابھی نہیں آ سکی — دوبارہ کوشش کرو»
const COPIED_STATUS = "";
const AUDIO_FAILED_MESSAGE = "";

// Empty-state starter questions, drawn from the diagram manifest's concepts.
// The first two are word-for-word the pre-generated canonical questions, so
// tapping them answers instantly from the canned set.
// Each starter carries its subject (tint) and the diagram it leads to (a
// live thumbnail on the card) — the empty state shows real illustration
// from the diagram set, not four identical boxes of text.
const STARTERS: { q: string; subject: "science" | "maths"; diagramId: string }[] = [
  { q: "sir plant cell aur animal cell mein kya farq hai", subject: "science", diagramId: "plant_cell" },
  { q: "area aur perimeter mein farq kya hai", subject: "maths", diagramId: "area_perimeter_rectangle" },
  { q: "photosynthesis kya hota hai", subject: "science", diagramId: "photosynthesis_basic" },
  { q: "sir 3/4 aur 2/3 mein se bara kon sa hai", subject: "maths", diagramId: "fraction_bars" },
];
const subjectClass = (s: "science" | "maths") => (s === "science" ? "sci" : "math-t");

// Three text sizes for the bubble text — Nastaliq at 16px is hard for many
// readers; 12-year-olds on small screens get up to 20px. Persisted.
const TEXT_SIZES = ["text-base", "text-lg", "text-xl"];
const TEXT_SIZE_KEY = "text_size";

// Theme switch (menu «رنگ»): «روشن» / «گہرا» (review 2026-08-29: two
// options only, no "follow the phone" item). Until the student taps one,
// the app follows the phone setting and the row shows which is in effect;
// a tap makes it stick. A stored choice is applied before first paint by
// the inline script in app/layout.tsx; here it is mirrored into state for
// the menu and into the theme-color metas so the Android status bar
// follows the page, not the phone setting.
const THEME_KEY = "ui_theme";
type Theme = "light" | "dark";
const THEME_OPTIONS: [Theme, string][] = [
  ["light", "روشن"],
  ["dark", "گہرا"],
];
const THEME_PAGE = { light: "#fff3d6", dark: "#14183a" };
function applyTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  document
    .querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]')
    .forEach((m) => {
      m.content = THEME_PAGE[t];
    });
}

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

// Clipboard with a fallback for older Android WebViews without the
// async clipboard API.
async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
      return true;
    } catch {
      return false;
    }
  }
}

const PRE_QUIZ_KEY = `quiz_pre_taken_${QUIZ_CHAPTER}`;
// First-run welcome: shown once (flag below), reachable from the menu after.
const WELCOME_KEY = "welcome_seen_v1";

// Conversation persistence: a refresh on a cheap phone with a flaky
// connection must not lose the session. Keyed by the anonymous sessionId,
// capped at the last 50 messages. lastConceptTag rides along (the server
// needs it to classify digit-free maths follow-ups). Diagrams ride inside
// their messages.
type StoredConversation = {
  messages: Message[];
  lastConceptTag?: string;
  // A message typed while offline, waiting for reconnect (capacity one).
  queued?: { id: string; text: string } | null;
  // Consecutive-correct streak on the current concept (rule 8's signal) —
  // persisted so a refresh doesn't lose an earned practice offer.
  streak?: { tag: string; count: number };
};

function conversationKey(): string {
  return `conversation_${getSessionId()}`;
}

function TypingDots() {
  return (
    <span className="flex items-center gap-1 py-1.5" aria-label="سوچ رہا ہوں">
      {[0, 1, 2].map((i) => (
        <span
          key={i}
          className="dot h-2 w-2 rounded-full bg-[var(--ui-ink-2)]"
          style={{ animationDelay: `${i * 150}ms` }}
        />
      ))}
    </span>
  );
}

export default function Home() {
  const [messages, setMessages] = useState<Message[]>([
    { id: "greeting", sender: "tutor", text: GREETING },
  ]);
  const [input, setInput] = useState("");
  // loading: dots bubble is visible (send → first delta / final).
  const [loading, setLoading] = useState(false);
  // busy: a request is in flight (send → final/error/abort). The submit
  // button is a STOP button while busy; new sends are blocked.
  const [busy, setBusy] = useState(false);
  // Maths turns can't stream (they're verified before anything shows) and
  // are the slow path — the server acks immediately so we can say so.
  const [mathWorking, setMathWorking] = useState(false);
  const [audioLoadingId, setAudioLoadingId] = useState<string | null>(null);
  // The tutor bubble currently being streamed into (writing caret), and a
  // one-shot flag that fires the send button's press animation.
  const [streamingId, setStreamingId] = useState<string | null>(null);
  const [sendPop, setSendPop] = useState(false);
  // Messages streamed live in this session: they took over the thinking
  // panel in place, so they must not play the entry animation (.msg-live).
  const liveIds = useRef<Set<string>>(new Set());
  // The message whose audio last failed to load — the سنیں button shows a
  // muted icon and stays tappable so the student can retry.
  const [audioFailedId, setAudioFailedId] = useState<string | null>(null);
  // The message whose voice is playing right now — its button reads «روکیں».
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [quizPhase, setQuizPhase] = useState<"pre" | "post" | null>(null);
  const [showWelcome, setShowWelcome] = useState(false);
  const [showTopics, setShowTopics] = useState(false);
  const [showLearned, setShowLearned] = useState(false);
  // Practice (مشق): the open bank's id, and the bank offered as a chip once
  // the student has 3+ consecutive correct answers on a covered concept.
  const [practiceBankId, setPracticeBankId] = useState<string | null>(null);
  const [practiceOffer, setPracticeOffer] = useState<string | null>(null);
  // Tap-and-hold gloss popover: term + gloss extracted from the tutor's own
  // prose, positioned near the pressed term.
  const [gloss, setGloss] = useState<{ term: string; text: string; x: number; y: number } | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  // Polish-pass state.
  const [fontStep, setFontStep] = useState(0);
  const [theme, setThemeState] = useState<Theme>("light");
  const [online, setOnline] = useState(true);
  const [followUps, setFollowUps] = useState<string[]>([]);
  const [showJump, setShowJump] = useState(false);
  // Offline queue (capacity one): the student's message waits as a bubble
  // with a clock marker and auto-sends on reconnect.
  const [queued, setQueued] = useState<{ id: string; text: string } | null>(null);
  const [slowWait, setSlowWait] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  // PWA install: the browser's beforeinstallprompt is stashed and only
  // surfaced after 3+ student messages — never on first load.
  const [installable, setInstallable] = useState(false);
  const installEvtRef = useRef<Event | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastConceptTag = useRef<string | undefined>(undefined);
  // Rule 8's signal, tracked client-side: consecutive 'correct' judgments
  // (prev_answer_correct) on concepts mapping to the same practice bank.
  const streakRef = useRef<{ tag: string; count: number }>({ tag: "", count: 0 });
  const audioUrls = useRef<Map<string, string>>(new Map());
  const currentAudio = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Blocks the save effect until the restore effect has run, so the initial
  // greeting-only render never overwrites a stored conversation.
  const hydrated = useRef(false);

  // Auto-scroll only when the reader is already near the bottom — streaming
  // must not yank someone who scrolled up to re-read. The jump button covers
  // the rest.
  const nearBottomRef = useRef(true);

  // Tap-and-hold glosses: the gloss text is never stored anywhere — it
  // appears once, inline, in the tutor's own prose ("energy ملتی ہے، یعنی
  // طاقت"). Extract every «<English term> … ، یعنی <gloss>» pair from the
  // conversation at render time, so a long-press on a term later in the
  // chat replays the tutor's own words. Covers only terms actually glossed
  // in THIS conversation with the یعنی pattern — by design (no unreviewed
  // glossary is ever shown).
  const glossary = useMemo(() => {
    const map = new Map<string, string>();
    const PATTERN = /([A-Za-z][A-Za-z ]*[A-Za-z]|[A-Za-z])[^۔\n]{0,40}?، یعنی ([^،۔\n]{1,60})/g;
    for (const m of messages) {
      if (m.sender !== "tutor" || !m.text) continue;
      for (const hit of m.text.matchAll(PATTERN)) {
        const term = hit[1].trim().toLowerCase();
        if (!map.has(term)) map.set(term, hit[2].trim());
      }
    }
    return map;
  }, [messages]);

  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function handlePressStart(e: React.PointerEvent) {
    const target = (e.target as HTMLElement).closest?.(".ltn");
    if (!target) return;
    const term = (target.textContent ?? "").trim().toLowerCase();
    const text = glossary.get(term);
    if (!text) return;
    const host = scrollRef.current;
    const rect = target.getBoundingClientRect();
    const hostRect = host?.getBoundingClientRect();
    pressTimer.current = setTimeout(() => {
      setGloss({
        term: target.textContent ?? "",
        text,
        x: rect.left + rect.width / 2 - (hostRect?.left ?? 0),
        y: rect.top - (hostRect?.top ?? 0) + (host?.scrollTop ?? 0),
      });
    }, 450);
  }

  function handlePressEnd() {
    if (pressTimer.current) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  }

  function updateScrollState() {
    const el = scrollRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    nearBottomRef.current = distance < 120;
    setShowJump(distance > 300);
  }

  function jumpToBottom() {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }

  useEffect(() => {
    const el = scrollRef.current;
    // Greeting-only conversation = the empty state: it opens at the top
    // (medallion first), never pinned to the bottom of a tall hero.
    if (el && nearBottomRef.current && messages.length > 1) el.scrollTop = el.scrollHeight;
  }, [messages, loading, followUps]);

  // Theme: a stored choice wins; otherwise mirror the phone setting into the
  // menu's pressed state and keep mirroring it until the student chooses.
  useEffect(() => {
    let stored: string | null = null;
    try {
      stored = localStorage.getItem(THEME_KEY);
    } catch {}
    if (stored === "light" || stored === "dark") {
      setThemeState(stored);
      applyTheme(stored);
      return;
    }
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const follow = () => setThemeState(mq.matches ? "dark" : "light");
    follow();
    mq.addEventListener("change", follow);
    return () => mq.removeEventListener("change", follow);
  }, []);

  // Escape closes the menu and hands focus back to the button that opened it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        menuButtonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  useEffect(() => {
    // The quiz no longer walls the front door (a first-time student facing
    // five maths questions is a bounce, and a confusion-dismissal corrupts
    // the opt-out data). It is facilitator-triggered: ?quiz=pre / ?quiz=post
    // open it directly, and the menu has a کوئز item. Logging, scoring and
    // the dismissed flag are unchanged — only the trigger moved.
    const quizParam = new URLSearchParams(window.location.search).get("quiz");
    if (quizParam === "pre" || quizParam === "post") {
      setQuizPhase(quizParam);
      // Strip the param so a refresh doesn't reopen the quiz mid-session.
      window.history.replaceState(null, "", window.location.pathname);
    } else if (!localStorage.getItem(WELCOME_KEY)) {
      setShowWelcome(true);
    }
    // The design-direction switch from the review round is retired: clear
    // anything a phone kept from opening a ?dir= link.
    try {
      delete document.documentElement.dataset.dir;
      localStorage.removeItem("ui_dir");
    } catch {}
    const stored = Number(localStorage.getItem(TEXT_SIZE_KEY));
    if (stored >= 0 && stored < TEXT_SIZES.length) setFontStep(stored);
    setOnline(navigator.onLine);
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    // PWA install: stash the browser prompt; shown later, on our terms.
    const onInstallable = (e: Event) => {
      e.preventDefault();
      installEvtRef.current = e;
      if (!localStorage.getItem("install_dismissed")) setInstallable(true);
    };
    window.addEventListener("beforeinstallprompt", onInstallable);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
      window.removeEventListener("beforeinstallprompt", onInstallable);
    };
  }, []);

  async function promptInstall() {
    const evt = installEvtRef.current as
      | (Event & { prompt: () => Promise<void> })
      | null;
    setInstallable(false);
    installEvtRef.current = null;
    try {
      await evt?.prompt();
    } catch {
      // Browser said no — nothing to surface.
    }
  }

  function dismissInstall() {
    setInstallable(false);
    try {
      localStorage.setItem("install_dismissed", "1");
    } catch {}
  }

  // Restore the persisted conversation (declared before the save effect so
  // it runs first on mount).
  useEffect(() => {
    try {
      const raw = localStorage.getItem(conversationKey());
      if (raw) {
        const stored = JSON.parse(raw) as StoredConversation;
        if (Array.isArray(stored.messages) && stored.messages.length > 0) {
          setMessages(stored.messages);
          lastConceptTag.current = stored.lastConceptTag;
          setFollowUps(followUpsFor(stored.lastConceptTag));
          if (stored.queued?.text) setQueued(stored.queued);
          if (stored.streak) {
            streakRef.current = stored.streak;
            const bank =
              stored.streak.count >= 3
                ? bankForConcept(stored.streak.tag)
                : undefined;
            if (bank) setPracticeOffer(bank.id);
          }
        }
      }
    } catch {
      // Corrupt or unavailable storage — start fresh, never block the chat.
    }
    hydrated.current = true;
  }, []);

  // Save when idle. Skipping saves while busy avoids a localStorage write on
  // every streamed delta; the final/error/abort path flips busy off and the
  // effect then writes the settled conversation.
  useEffect(() => {
    if (!hydrated.current || busy) return;
    try {
      const stored: StoredConversation = {
        messages: messages.slice(-50).map((m) => ({ ...m, live: undefined })),
        lastConceptTag: lastConceptTag.current,
        queued,
        streak: streakRef.current.count > 0 ? streakRef.current : undefined,
      };
      localStorage.setItem(conversationKey(), JSON.stringify(stored));
    } catch {
      // Quota/unavailable — persistence is best-effort.
    }
  }, [messages, queued, busy]);

  // Reconnect flush: when the connection returns with a message queued,
  // send it. Sends are blocked while a message is queued, so the queued
  // bubble is always the last message and runTurn's history stays coherent.
  useEffect(() => {
    if (online && queued && !busy) {
      const q = queued;
      setQueued(null);
      void runTurn(q.text, messages);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online, queued, busy]);

  function setFontSize(step: number) {
    setFontStep(step);
    try {
      localStorage.setItem(TEXT_SIZE_KEY, String(step));
    } catch {}
  }

  function setTheme(t: Theme) {
    setThemeState(t);
    applyTheme(t);
    try {
      localStorage.setItem(THEME_KEY, t);
    } catch {}
  }

  function dismissQuiz() {
    if (quizPhase === "pre") localStorage.setItem(PRE_QUIZ_KEY, "1");
    setQuizPhase(null);
  }

  function dismissWelcome() {
    try {
      localStorage.setItem(WELCOME_KEY, "1");
    } catch {}
    setShowWelcome(false);
  }

  // Deliberate reset — the only way the conversation is cleared.
  function newChat() {
    // Proposal string pending native review — matches the «نیا سوال» label.
    if (messages.length > 1 && !window.confirm("نیا سوال شروع کریں؟")) return;
    abortRef.current?.abort();
    stopAudio();
    // The cached voice clips belong to the cleared conversation.
    audioUrls.current.forEach((u) => URL.revokeObjectURL(u));
    audioUrls.current.clear();
    setMessages([{ id: "greeting", sender: "tutor", text: GREETING }]);
    setFollowUps([]);
    setQueued(null);
    setPracticeOffer(null);
    setPracticeBankId(null);
    lastConceptTag.current = undefined;
    streakRef.current = { tag: "", count: 0 };
    try {
      localStorage.removeItem(conversationKey());
    } catch {}
  }

  // Runs one request. `baseList` is the message list ENDING with the student
  // message whose content is `text` — shared by fresh sends and retries.
  async function runTurn(text: string, baseList: Message[]) {
    setBusy(true);
    setLoading(true);
    setFollowUps([]);
    setSlowWait(false);
    const slowTimer = setTimeout(() => setSlowWait(true), 15000);

    // The API requires the first turn to be a user turn, so history starts at
    // the student's first message (drops the greeting) and skips error bubbles.
    const firstStudentIdx = baseList.findIndex((m) => m.sender === "student");
    // Tutor turns include the check_question — without it the model can't
    // see the question it asked, and the student's answer looks unprompted.
    const history = baseList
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
    // Speaking pace. The model lands display text in bursts (~50
    // characters every half second); shown as it lands, the panel
    // stutters. The burst is buffered and released a WORD at a time at a
    // steady ~140 characters/s (above the model's average, so the buffer
    // never grows) — whole words, so Nastaliq glyphs never reshape under
    // the reader's eye. Reduced-motion readers get text as it arrives;
    // `final` flushes whatever is left.
    let shown = 0;
    let credit = 0;
    let lastTick = 0;
    let lastShow = 0;
    let raf = 0;
    const paced = !window.matchMedia("(prefers-reduced-motion: reduce)")
      .matches;
    const show = (upto: number) => {
      shown = upto;
      const id = tutorId;
      const t = streamed.slice(0, upto);
      setMessages((prev) =>
        prev.map((m) => (m.id === id ? { ...m, text: t } : m)),
      );
    };
    const pump = (now: number) => {
      raf = 0;
      const dt = lastTick ? Math.min(now - lastTick, 50) : 16;
      lastTick = now;
      credit = Math.min(credit + (dt / 1000) * 140, 80);
      // Furthest word boundary the credit reaches; a trailing partial word
      // waits for its next delta (or the final flush).
      const rest = streamed.slice(shown);
      let next = shown;
      const re = /\s+/g;
      let m: RegExpExecArray | null;
      while ((m = re.exec(rest))) {
        const boundary = shown + m.index + m[0].length;
        if (boundary - shown > credit) break;
        next = boundary;
      }
      // At most ~16 updates a second: each one re-renders the list, and a
      // cheap phone should spend its frames on the words, not on React.
      if (next > shown && now - lastShow >= 60) {
        credit -= next - shown;
        lastShow = now;
        show(next);
      }
      if (shown < streamed.length) raf = requestAnimationFrame(pump);
    };
    const applyFinal = (data: TutorResponse, interactionId?: string) => {
      lastConceptTag.current = data.concept_tag;
      recordLearned(data.concept_tag);
      setFollowUps(followUpsFor(data.concept_tag));
      // Rule 8's signal, for the practice (مشق) offer: count consecutive
      // 'correct' judgments on concepts mapping to the same practice bank;
      // wrong/partial resets; a turn with no judgment (null — nothing was
      // asked last turn) leaves the streak alone.
      if (data.prev_answer_correct === "correct") {
        const prev = streakRef.current;
        const prevBank = prev.tag ? bankForConcept(prev.tag) : undefined;
        const sameConcept =
          prev.tag === data.concept_tag ||
          (prevBank !== undefined && prevBank === bankForConcept(data.concept_tag));
        streakRef.current = {
          tag: data.concept_tag,
          count: sameConcept ? prev.count + 1 : 1,
        };
      } else if (data.prev_answer_correct) {
        streakRef.current = { tag: data.concept_tag, count: 0 };
      }
      const offer =
        streakRef.current.count >= 3
          ? bankForConcept(streakRef.current.tag)
          : undefined;
      setPracticeOffer(offer ? offer.id : null);
      const finalFields = {
        text: data.display,
        checkQuestion: data.check_question,
        speech: data.speech,
        interactionId,
        diagram: data.diagram_id
          ? { id: data.diagram_id, highlight: data.highlight }
          : undefined,
        live: true,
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

    const controller = new AbortController();
    abortRef.current = controller;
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
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        throw Object.assign(new Error(`HTTP ${res.status}`), {
          httpStatus: res.status,
        });
      }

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
              // flushSync: the EMPTY bubble must reach the DOM before any
              // text does. Batched with the first delta, the node would be
              // inserted with text inside it — and an insertion into the
              // role="log" region is announceable even though the node is
              // aria-live="off". Inserted empty, every character afterwards
              // is a mutation inside the off subtree: silent by spec.
              liveIds.current.add(id);
              flushSync(() => {
                setMessages((prev) => [
                  ...prev,
                  { id, sender: "tutor", text: "" },
                ]);
                setLoading(false);
                setStreamingId(id);
              });
            }
            if (paced) {
              if (!raf) raf = requestAnimationFrame(pump);
            } else {
              show(streamed.length);
            }
          } else if (ev.t === "final" && ev.data) {
            if (raf) cancelAnimationFrame(raf);
            raf = 0;
            if (tutorId && shown < streamed.length) show(streamed.length);
            applyFinal(ev.data, ev.interactionId ?? undefined);
            setLoading(false);
            setMathWorking(false);
          }
        }
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        // Deliberate stop — keep whatever already streamed, no error bubble.
      } else if (!navigator.onLine) {
        // Connection dropped mid-turn: queue the message for reconnect
        // instead of an error bubble — the banner explains what happens.
        const studentId = baseList[baseList.length - 1]?.id ?? newId();
        setQueued({ id: studentId, text });
      } else {
        const status = (err as { httpStatus?: number })?.httpStatus;
        const message =
          status === 429
            ? RATE_MESSAGE
            : status && status >= 500
              ? SERVER_MESSAGE
              : NETWORK_MESSAGE;
        setMessages((prev) => [
          ...prev,
          {
            id: newId(),
            sender: "tutor",
            text: message,
            isError: true,
            retryText: text,
            live: true,
          },
        ]);
      }
    } finally {
      clearTimeout(slowTimer);
      setSlowWait(false);
      if (raf) cancelAnimationFrame(raf);
      setStreamingId(null);
      abortRef.current = null;
      setLoading(false);
      setMathWorking(false);
      setBusy(false);
    }
  }

  function sendMessage(text: string) {
    if (!text || busy || queued) return;
    const studentMessage: Message = { id: newId(), sender: "student", text };
    const withStudent = [...messages, studentMessage];
    setMessages(withStudent);
    setInput("");
    setSendPop(true);
    setTimeout(() => setSendPop(false), 340);
    // A physical tick under the thumb on phones that have one (Android);
    // a no-op elsewhere.
    try {
      navigator.vibrate?.(10);
    } catch {}
    nearBottomRef.current = true;
    if (!navigator.onLine) {
      // Offline: park it as a queued bubble; the reconnect effect sends it.
      setQueued({ id: studentMessage.id, text });
      return;
    }
    void runTurn(text, withStudent);
  }

  // Resends the failed turn: drops the error bubble and re-runs the request
  // against the same student message (still the last real message).
  function retryTurn(errorId: string) {
    if (busy) return;
    const errorMsg = messages.find((m) => m.id === errorId);
    if (!errorMsg?.retryText) return;
    const withoutError = messages.filter((m) => m.id !== errorId);
    setMessages(withoutError);
    void runTurn(errorMsg.retryText, withoutError);
  }

  function stopTurn() {
    abortRef.current?.abort();
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    sendMessage(input.trim());
  }

  async function handleCopy(message: Message) {
    const text = message.checkQuestion
      ? `${message.text}\n\n${message.checkQuestion}`
      : message.text;
    if (await copyToClipboard(text)) {
      setCopiedId(message.id);
      setTimeout(() => setCopiedId((c) => (c === message.id ? null : c)), 1500);
    }
  }

  // Stop the voice. A bubble's «روکیں» is the only stop control, so this is
  // also the cleanup for every path that takes the bubble off screen — the
  // voice must never outlive the button that can stop it.
  const stopAudio = useCallback(() => {
    const a = currentAudio.current;
    if (a) {
      a.onended = null;
      a.onerror = null;
      a.pause();
      currentAudio.current = null;
    }
    setPlayingId(null);
  }, []);

  // Leaving the conversation — quiz, welcome, topics, learned, practice —
  // hides the playing bubble, so it stops the voice.
  useEffect(() => {
    if (quizPhase || showWelcome || showTopics || showLearned || practiceBankId) {
      stopAudio();
    }
  }, [quizPhase, showWelcome, showTopics, showLearned, practiceBankId, stopAudio]);

  async function handlePlay(message: Message) {
    if (!message.speech || audioLoadingId) return;

    // Second tap on the bubble that is speaking = stop.
    if (playingId === message.id) {
      stopAudio();
      return;
    }
    stopAudio();

    let url = audioUrls.current.get(message.id);
    if (!url) {
      setAudioLoadingId(message.id);
      setAudioFailedId(null);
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
        // Not silent any more: the button flips to a muted icon (and the
        // message slot, once its string is approved) and stays tappable.
        setAudioFailedId(message.id);
        return;
      } finally {
        setAudioLoadingId(null);
      }
    }

    const audio = new Audio(url);
    currentAudio.current = audio;
    setPlayingId(message.id);
    const done = () => {
      if (currentAudio.current !== audio) return;
      currentAudio.current = null;
      setPlayingId(null);
    };
    audio.onended = done;
    audio.onerror = () => {
      done();
      setAudioFailedId(message.id);
    };
    audio.play().catch(() => {
      done();
      setAudioFailedId(message.id);
    });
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

  // First-run welcome — what this is, in a 12-year-old's terms, before any
  // conversation. Urdu copy pending native review (proposal A rendered).
  if (showLearned) {
    return <LearnedView onClose={() => setShowLearned(false)} />;
  }

  const practiceBank = practiceBankId ? bankById(practiceBankId) : undefined;
  if (practiceBank) {
    return (
      <PracticeQuiz
        bank={practiceBank}
        sessionId={getSessionId()}
        onClose={() => setPracticeBankId(null)}
      />
    );
  }

  if (showTopics) {
    return (
      <TopicBrowser
        onClose={() => setShowTopics(false)}
        onPick={(ask) => {
          setShowTopics(false);
          // Mid-turn or with a message queued, sendMessage would silently
          // drop the pick — park it in the input instead, ready to send.
          if (busy || queued) {
            setInput(ask);
            return;
          }
          sendMessage(ask);
        }}
        onPractice={(bankId) => {
          setShowTopics(false);
          setPracticeBankId(bankId);
        }}
      />
    );
  }

  if (showWelcome) {
    return (
      <div className="flex h-dvh items-center justify-center bg-[var(--ui-page-dim)] p-4">
        <div
          dir="rtl"
          className="card w-full max-w-md rounded-2xl bg-[var(--ui-paper)] p-6 text-center"
        >
          <span className="medallion" aria-hidden="true">
            <AppMark size={64} />
          </span>
          <h1 className="mb-4 flex justify-center">
            <Wordmark size="lg" mark={false} />
          </h1>
          {/* Identity review 2026-08-24 (W2): only «یہ ٹیوٹر» → «رہنما» in the
              already-reviewed sentence; no new sentence added. */}
          <p className="mb-2 leading-loose text-[var(--ui-ink)]">
            سائنس یا maths میں کچھ سمجھ نہ آئے تو یہاں پوچھ لو۔ رہنما تمہاری
            کتاب کے حساب سے سمجھاتا ہے۔
          </p>
          <p className="mb-6 leading-loose text-[var(--ui-ink)]">
            لکھو جیسے چاہو — Roman Urdu یا اردو، دونوں چلتے ہیں۔
          </p>
          <button
            type="button"
            onClick={dismissWelcome}
            className="tap h-12 w-full rounded-full bg-[var(--ui-accent)] text-base font-semibold text-[var(--ui-accent-text)]"
          >
            چلو شروع کرتے ہیں
          </button>
        </div>
      </div>
    );
  }

  const showStarters = messages.length === 1 && !loading;
  const textSize = TEXT_SIZES[fontStep];

  return (
    <div className="flex h-dvh justify-center bg-[var(--ui-page-dim)]">
      {/* Phone-width column on mobile; wider, bordered column on desktop so
          the layout doesn't look stranded — mobile stays the primary target. */}
      <div className="ui-ground relative flex h-full w-full max-w-md flex-col overflow-hidden min-[28rem]:border-x min-[28rem]:border-[var(--ui-line)] min-[28rem]:shadow-sm md:max-w-xl lg:max-w-2xl">
        <TruckBand />
        <header
          className="relative z-20 shrink-0 border-b border-[var(--ui-line)] px-4 py-3 text-center"
          onBlur={(e) => {
            // Focus leaving the header (past the last item, or into the
            // chat) closes the menu — the keyboard equivalent of tapping away.
            if (menuOpen && !e.currentTarget.contains(e.relatedTarget as Node | null)) {
              setMenuOpen(false);
            }
          }}
        >
          <h1 className="inline-flex items-center text-lg font-semibold text-[var(--ui-ink)]">
            <Wordmark size="sm" />
          </h1>
          <div className="absolute inset-y-0 left-2 my-auto flex items-center">
            <button
              type="button"
              onClick={newChat}
              className="flex h-11 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-[var(--ui-accent-ink)]"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-[18px] w-[18px]"
                aria-hidden="true"
              >
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <path d="M12 8v8M8 12h8" />
              </svg>
              نیا سوال
            </button>
          </div>
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="مینیو"
            aria-expanded={menuOpen}
            className="absolute inset-y-0 right-2 my-auto flex h-11 w-11 items-center justify-center rounded-full text-[var(--ui-ink-2)]"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          {menuOpen && (
            <>
              <div
                dir="rtl"
                className="card menu-in absolute right-2 top-full z-20 mt-1 w-60 rounded-xl bg-[var(--ui-paper)] py-1 text-right"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setQuizPhase("post");
                  }}
                  className="flex h-11 w-full items-center px-4 text-sm font-medium text-[var(--ui-ink)] active:bg-[var(--ui-paper)]"
                >
                  کوئز
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowTopics(true);
                  }}
                  className="flex h-11 w-full items-center px-4 text-sm font-medium text-[var(--ui-ink)] active:bg-[var(--ui-paper)]"
                >
                  سب topics
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowLearned(true);
                  }}
                  className="flex h-11 w-full items-center px-4 text-sm font-medium text-[var(--ui-ink)] active:bg-[var(--ui-paper)]"
                >
                  اب تک کیا سیکھا
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    setShowWelcome(true);
                  }}
                  className="flex h-11 w-full items-center px-4 text-sm font-medium text-[var(--ui-ink)] active:bg-[var(--ui-paper)]"
                >
                  یہ کیا ہے
                </button>
                {/* Text size lives in the menu with a written label — the old
                    bare «اا» header glyph read as broken text. Option labels
                    are proposal strings pending native review. */}
                <div className="mt-1 border-t border-[var(--ui-line)] px-4 pb-2 pt-2">
                  <p className="text-xs text-[var(--ui-ink-2)]">حروف کا سائز</p>
                  <div className="mt-2 flex gap-1.5">
                    {["چھوٹا", "درمیانہ", "بڑا"].map((label, i) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setFontSize(i)}
                        aria-pressed={fontStep === i}
                        className={`tap h-11 min-w-0 flex-1 rounded-lg border text-sm ${
                          fontStep === i
                            ? "border-[var(--ui-accent)] bg-[var(--ui-accent-tint)] font-semibold text-[var(--ui-accent-ink)]"
                            : "border-[var(--ui-line)] text-[var(--ui-ink)]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-[var(--ui-ink-2)]">رنگ</p>
                  <div className="mt-2 flex gap-1.5">
                    {THEME_OPTIONS.map(([value, label]) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setTheme(value)}
                        aria-pressed={theme === value}
                        className={`tap h-11 min-w-0 flex-1 rounded-lg border text-sm ${
                          theme === value
                            ? "border-[var(--ui-accent)] bg-[var(--ui-accent-tint)] font-semibold text-[var(--ui-accent-ink)]"
                            : "border-[var(--ui-line)] text-[var(--ui-ink)]"
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              {/* Backdrop close: a real button, after the items in DOM order,
                  so Tab reaches it and a screen reader names it. */}
              <button
                type="button"
                aria-label="بند کریں"
                onClick={() => setMenuOpen(false)}
                className="fixed inset-0 z-10 cursor-default"
              />
            </>
          )}
        </header>

        {!online && (
          <div
            dir="rtl"
            className="shrink-0 border-b border-[var(--ui-line)] bg-[var(--ui-amber-bg)] px-4 py-2 text-center text-sm text-[var(--ui-amber-ink)]"
          >
            {messages.length === 1
              ? "ابھی انٹرنیٹ نہیں ہے۔ topics دیکھ لو، سوال لکھ لو — نیٹ آتے ہی بھیج دوں گا۔"
              : QUEUED_MESSAGE}
          </div>
        )}


        <div className="relative z-10 min-h-0 flex-1">
          <div
            ref={scrollRef}
            onScroll={() => {
              updateScrollState();
              if (gloss) setGloss(null);
            }}
            onPointerDown={handlePressStart}
            onPointerUp={handlePressEnd}
            onPointerCancel={handlePressEnd}
            onPointerMove={handlePressEnd}
            onContextMenu={(e) => {
              if ((e.target as HTMLElement).closest?.(".ltn")) e.preventDefault();
            }}
            role="log"
            aria-live="polite"
            aria-relevant="additions"
            className={`h-full overflow-y-auto overscroll-contain p-4 ${textSize}`}
          >
            {showStarters ? (
              /* Empty state: centered greeting over a 2-column grid of
                 starter cards, then a full-width topics card — the chat-
                 product convention, not a stacked form. The greeting
                 message stays in state; it renders as a bubble only once
                 a conversation exists. */
              <div dir="rtl" className="flex min-h-full flex-col gap-7 py-4 [justify-content:safe_center]">
                <div className="flex flex-col items-center text-center">
                  <span className="medallion" aria-hidden="true">
                    <AppMark size={64} />
                  </span>
                  <h2 className="mt-5 text-2xl font-bold leading-relaxed text-[var(--ui-ink)]">
                    {GREETING_HEAD}
                  </h2>
                  <p className="mt-1 text-base leading-loose text-[var(--ui-ink-2)]">
                    {GREETING_SUB}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-2" dir="ltr">
                  {STARTERS.map((s) => (
                    <button
                      key={s.q}
                      type="button"
                      onClick={() => sendMessage(s.q)}
                      className={`tap card flex flex-col items-start gap-2 rounded-2xl p-3 text-left text-sm font-medium leading-snug active:ring-2 active:ring-[var(--ui-accent)] ${subjectClass(s.subject)}`}
                    >
                      <span
                        className="dg-thumb block h-12 w-12 overflow-hidden rounded-xl bg-white ring-1 ring-black/10"
                        aria-hidden="true"
                      >
                        <Diagram diagramId={s.diagramId} highlight={[]} />
                      </span>
                      {s.q}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => setShowTopics(true)}
                    className="tap card col-span-2 flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-[var(--ui-paper)] px-4 py-3 text-sm font-medium text-[var(--ui-accent-ink)] active:bg-[var(--ui-accent-tint)]"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      className="h-4 w-4"
                      aria-hidden="true"
                    >
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                    </svg>
                    sab topics dekho
                  </button>
                </div>
              </div>
            ) : (
            <div className="flex flex-col gap-3">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={`flex ${
                    message.sender === "student"
                      ? "msg-student justify-end"
                      : `msg-tutor justify-start${liveIds.current.has(message.id) ? " msg-live" : ""}`
                  }`}
                >
                  <div
                    dir="rtl"
                    aria-live={message.sender === "tutor" ? "off" : undefined}
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 md:max-w-[75%] ${
                      message.sender === "student"
                        ? "bub-student card rounded-br-md bg-[var(--ui-accent)] text-[var(--ui-accent-text)]"
                        : `card bub-tutor rounded-bl-md border border-[var(--ui-line)] bg-[var(--ui-paper)] text-[var(--ui-ink)]${
                            message.id === streamingId ? " streaming" : ""
                          }`
                    }`}
                  >
                    {message.sender === "tutor" ? (
                      // Staged response: each \n\n block is a step (.para);
                      // the closing «یاد رکھ…» line gets the quiet tint.
                      message.text.split(/\n{2,}/).map((para, i, all) => (
                        <p
                          key={i}
                          className={`para${i === all.length - 1 ? " para-last" : ""}${
                            i === all.length - 1 && para.startsWith("یاد رکھ")
                              ? " para-remember"
                              : ""
                          }`}
                        >
                          <BidiText text={para} />
                        </p>
                      ))
                    ) : (
                      <p className="whitespace-pre-line leading-loose">
                        {message.text}
                        {queued?.id === message.id && (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          className="mr-2 inline h-4 w-4 align-middle opacity-80"
                          aria-hidden="true"
                        >
                          <circle cx="12" cy="12" r="9" />
                          <path d="M12 7v5l3 2" />
                        </svg>
                        )}
                        {queued?.id === message.id && (
                          <span className="sr-only">{QUEUED_MESSAGE}</span>
                        )}
                      </p>
                    )}
                    {message.diagram && (
                      <InlineDiagram
                        diagramId={message.diagram.id}
                        highlight={message.diagram.highlight}
                      />
                    )}
                    {message.checkQuestion && (
                      <p className="cq mt-3 border-t border-[var(--ui-line)] pt-3 font-semibold leading-loose text-[var(--ui-ink)]">
                        <BidiText text={message.checkQuestion} />
                      </p>
                    )}
                    {message.isError && message.retryText && (
                      <button
                        type="button"
                        onClick={() => retryTurn(message.id)}
                        disabled={busy}
                        className="tap mt-2 flex h-11 items-center gap-2 rounded-lg bg-[var(--ui-accent)] px-4 text-sm font-semibold text-[var(--ui-accent-text)] disabled:opacity-60"
                      >
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="h-4 w-4"
                          aria-hidden="true"
                        >
                          <path d="M21 12a9 9 0 1 1-2.64-6.36M21 4v5h-5" />
                        </svg>
                        دوبارہ بھیجیں
                      </button>
                    )}
                    {message.sender === "tutor" &&
                      !message.isError &&
                      message.id !== "greeting" &&
                      message.text && (
                        <span className="-mx-1 mt-2.5 flex w-[calc(100%+0.5rem)] items-center gap-4 border-t border-[var(--ui-line)] pt-1">
                          {message.speech && (
                            <button
                              type="button"
                              onClick={() => handlePlay(message)}
                              disabled={audioLoadingId !== null}
                              className="tap flex h-11 items-center gap-2 text-sm font-medium text-[var(--ui-accent-ink)] disabled:opacity-60"
                            >
                              {audioLoadingId === message.id ? (
                                <span
                                  className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                                  aria-hidden="true"
                                />
                              ) : audioFailedId === message.id ? (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  className="h-4 w-4 text-[var(--ui-danger)]"
                                  aria-hidden="true"
                                >
                                  <path d="M11 5 6 9H2v6h4l5 4V5Z" />
                                  <path d="m22 9-6 6M16 9l6 6" />
                                </svg>
                              ) : playingId === message.id ? (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                >
                                  <rect x="5" y="5" width="14" height="14" rx="2.5" />
                                </svg>
                              ) : (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  className="h-4 w-4"
                                  aria-hidden="true"
                                >
                                  <path d="M8 5.14v13.72a1 1 0 0 0 1.5.86l11-6.86a1 1 0 0 0 0-1.72l-11-6.86A1 1 0 0 0 8 5.14Z" />
                                </svg>
                              )}
                              {playingId === message.id ? "روکیں" : "سنیں"}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleCopy(message)}
                            aria-label="کاپی کریں"
                            className="tap flex h-11 w-11 items-center justify-center text-[var(--ui-ink-2)]"
                          >
                            {copiedId === message.id ? (
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="h-4 w-4 text-[var(--ui-accent-ink)]"
                                aria-hidden="true"
                              >
                                <path d="M20 6 9 17l-5-5" />
                              </svg>
                            ) : (
                              <svg
                                xmlns="http://www.w3.org/2000/svg"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                className="h-4 w-4"
                                aria-hidden="true"
                              >
                                <rect width="13" height="13" x="9" y="9" rx="2" />
                                <path d="M5 15V5a2 2 0 0 1 2-2h10" />
                              </svg>
                            )}
                          </button>
                          {audioFailedId === message.id && AUDIO_FAILED_MESSAGE && (
                            <span className="text-sm text-[var(--ui-danger)]">
                              {AUDIO_FAILED_MESSAGE}
                            </span>
                          )}
                        </span>
                      )}
                  </div>
                  {/* The tutor bubble above is aria-live="off" (streaming
                      deltas must not re-announce). This hidden copy is added
                      ONCE when the turn settles, so the log announces it
                      exactly once — and never for restored history. */}
                  {message.sender === "tutor" && message.live && (
                    <p className="sr-only">
                      {message.text}
                      {message.checkQuestion ? ` ${message.checkQuestion}` : ""}
                    </p>
                  )}
                </div>
              ))}

              {(followUps.length > 0 || practiceOffer) && !busy && (
                <div className="flex flex-wrap gap-2" dir="ltr" aria-live="off">
                  {practiceOffer && (
                    <button
                      type="button"
                      dir="rtl"
                      onClick={() => setPracticeBankId(practiceOffer)}
                      disabled={!!queued}
                      className="tap chip-in flex min-h-11 items-center gap-1.5 rounded-full border border-[var(--ui-line)] bg-[var(--ui-paper)] px-4 py-2 text-sm font-medium text-[var(--ui-accent-ink)] active:border-[var(--ui-accent)] active:bg-[var(--ui-accent-tint)] disabled:opacity-40"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="h-4 w-4"
                        aria-hidden="true"
                      >
                        <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                      </svg>
                      مشق
                    </button>
                  )}
                  {followUps.map((q, i) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => sendMessage(q)}
                      disabled={!!queued}
                      style={{ animationDelay: `${(practiceOffer ? i + 1 : i) * 45}ms` }}
                      className={`tap chip-in min-h-11 rounded-full px-4 py-2 text-left text-sm font-medium leading-snug active:ring-2 active:ring-[var(--ui-accent)] disabled:opacity-40 ${
                        lastConceptTag.current?.startsWith("math") ? "math-t" : "sci"
                      }`}
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              {loading && (
                <div className="msg-tutor flex justify-start">
                  <div
                    dir="rtl"
                    className="card rounded-2xl rounded-bl-md border border-[var(--ui-line)] bg-[var(--ui-paper)] px-4 py-3"
                  >
                    <span className="flex items-center gap-2 text-base text-[var(--ui-ink-2)]">
                      <TypingDots />
                      {slowWait
                        ? SLOW_MESSAGE
                        : mathWorking
                          ? "اچھا سوال ہے، ذرا سوچ کر بتاتا ہوں…"
                          : "ذرا سوچنے دو…"}
                    </span>
                  </div>
                </div>
              )}
            </div>
            )}
          </div>

          {/* Status announcements that live outside the log: copied and
              audio-failed. Text arrives from constants that stay empty until
              their strings clear native review. */}
          <div role="status" aria-live="polite" className="sr-only">
            {copiedId ? COPIED_STATUS : audioFailedId ? AUDIO_FAILED_MESSAGE : ""}
          </div>

          {gloss && (
            <button
              type="button"
              dir="rtl"
              onClick={() => setGloss(null)}
              className="absolute z-10 max-w-[80%] -translate-x-1/2 rounded-xl border border-[var(--ui-line)] bg-[var(--ui-page)] px-4 py-2 text-sm leading-loose text-[var(--ui-ink)] shadow-lg"
              style={{
                left: gloss.x,
                top: Math.max(4, gloss.y - (scrollRef.current?.scrollTop ?? 0) - 56),
              }}
            >
              <span dir="ltr" className="font-semibold text-[var(--ui-accent-ink)]">
                {gloss.term}
              </span>
              {" — "}
              {gloss.text}
            </button>
          )}

          {showJump && (
            <button
              type="button"
              onClick={jumpToBottom}
              aria-label="نیچے جائیں"
              className="jump-in absolute bottom-3 left-1/2 flex h-11 w-11 -translate-x-1/2 items-center justify-center rounded-full bg-[var(--ui-ink)]/90 text-[var(--ui-page)] shadow-lg"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-5 w-5"
                aria-hidden="true"
              >
                <path d="M12 5v14m7-7-7 7-7-7" />
              </svg>
            </button>
          )}
        </div>

        {installable &&
          messages.filter((m) => m.sender === "student").length >= 3 && (
            <div
              dir="rtl"
              className="flex shrink-0 items-center gap-2 border-t border-[var(--ui-line)] bg-[var(--ui-paper)] px-4 py-2"
            >
              <span className="min-w-0 flex-1 text-sm leading-snug text-[var(--ui-ink)]">
                یہ app فون پر رکھ لو — اگلی بار سیدھا کھلے گی
              </span>
              <button
                type="button"
                onClick={promptInstall}
                className="tap h-11 shrink-0 rounded-full bg-[var(--ui-accent)] px-4 text-sm font-semibold text-[var(--ui-accent-text)]"
              >
                رکھ لو
              </button>
              <button
                type="button"
                onClick={dismissInstall}
                aria-label="بند کریں"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[var(--ui-ink-2)]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  className="h-4 w-4"
                  aria-hidden="true"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

        <form
          onSubmit={handleSubmit}
          className="relative z-10 shrink-0 border-t border-[var(--ui-line)] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
        >
          {/* One rounded field with the send button flush inside it; the
              whole container takes the accent focus ring. */}
          <div className="card flex items-center gap-1 rounded-full border border-[var(--ui-line)] bg-[var(--ui-paper)] p-1 focus-within:border-[var(--ui-accent)]">
            <input
              type="text"
              dir="rtl"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="اپنا سوال یہاں لکھیں..."
              className="h-11 min-w-0 flex-1 bg-transparent px-3 text-base text-[var(--ui-ink)] outline-none placeholder:text-[var(--ui-ink-2)]"
            />
            {/* The send button stays for the 340ms of its fire (sendPop) so
                the press is seen; the stop button takes over after. */}
            {busy && !sendPop ? (
              <button
                type="button"
                onClick={stopTurn}
                aria-label="روکیں"
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ui-ink-2)] text-[var(--ui-page)]"
              >
                <span
                  className="block h-3.5 w-3.5 rounded-[3px] bg-[var(--ui-page)]"
                  aria-hidden="true"
                />
              </button>
            ) : (
              <button
                type="submit"
                aria-label="بھیجیں"
                disabled={!!queued}
                className={`tap flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[var(--ui-accent)] text-[var(--ui-accent-text)] disabled:bg-[var(--ui-page-dim)] disabled:text-[var(--ui-ink-2)]${sendPop ? " send-fire" : ""}`}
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
            )}
          </div>
        </form>
        <TruckBand />
      </div>
    </div>
  );
}
