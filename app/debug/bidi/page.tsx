import { requireDebugRoutes } from "@/lib/debugGate";
import BidiText, { detectExpressions } from "../../BidiText";

// SPEC.md 11.6 — deliberate mixed-direction test page. Each case renders
// twice inside a real tutor-bubble replica (same classes as app/page.tsx):
// left column exactly as production rendered before the fix (raw text node
// in a dir="rtl" paragraph), right column through the same BidiText
// component the chat now uses. Expected outcomes below were computed with a
// UAX#9 implementation (python-bidi) before this page was built — they are
// predictions to verify against, not assumptions.

type Case = {
  n: number;
  title: string;
  text: string;
  expected: string;
  asListItem?: boolean;
};

// Captured live from POST /api/explain on 2026-07-28 ("sir 3/4 aur 2/3
// mein bara kon", fresh session) — a real production display string, not
// retyped. Note it survives even WITHOUT isolation: its only expressions
// are bare fractions separated by Urdu words, which resolve as single
// Arabic-number runs. The bug only bites compound expressions.
const TURN1_DISPLAY =
  "fractions کا موازنہ اکثر مشکل لگتا ہے، کیونکہ نیچے والا نمبر الگ الگ ہوتا ہے۔ لیکن ایک آسان طریقہ ہے۔\n\nدو روٹیوں کی مثال لیتے ہیں۔ فرض کرو دونوں پوری نہیں، ہر ایک میں سے تھوڑا حصہ کھایا جا چکا ہے۔\n\nجس روٹی میں سے کم حصہ نکلا ہو، وہی زیادہ بچی ہوگی۔\n\nاب یہی ترکیب 3/4 اور 2/3 پر لگاؤ۔ دیکھو ہر ایک میں سے کتنا حصہ غائب ہے۔";

const CASES: Case[] = [
  {
    n: 1,
    title: "Urdu sentence with one LTR expression",
    text: "جواب نکالنے کے لیے 3/4 + 2/3 جمع کرو۔",
    expected:
      "BROKEN without isolation: fractions swap around the + (displays 2/3 + 3/4). Fixed with.",
  },
  {
    n: 2,
    title: "Urdu with two separate expressions",
    text: "پہلے 3/4 + 1/4 حل کرو، پھر 2/3 + 1/3 حل کرو۔",
    expected:
      "BROKEN without isolation: operands swap inside each expression. Fixed with.",
  },
  {
    n: 3,
    title: "Expression at the very start of an Urdu sentence",
    text: "3/4 + 2/3 کا جواب سوچو۔",
    expected:
      "BROKEN without isolation: internal swap (position at right edge is correct either way). Fixed with.",
  },
  {
    n: 4,
    title: "Expression at the end, followed by ۔",
    text: "اس کا جواب ہے 3/4 + 2/3۔",
    expected:
      "BROKEN without isolation: internal swap. The ۔ itself sits correctly even without isolation — U+06D4 is a strong RTL character (bidi class AL), unlike a Latin full stop. Fixed with.",
  },
  {
    n: 5,
    title: "A negative number inside Urdu text",
    text: "سردیوں میں درجہ حرارت -5 ہو جاتا ہے۔",
    expected:
      "BROKEN without isolation: minus lands on the wrong side of the digit (displays 5-). Fixed with.",
  },
  {
    n: 6,
    title: "A fraction followed immediately by Urdu text",
    text: "3/4میں کم حصہ غائب ہے۔",
    expected:
      "Renders correctly even WITHOUT isolation — a bare fraction after Urdu resolves as one Arabic-number run. Both columns should look identical.",
  },
  {
    n: 7,
    title: "Parentheses around an expression inside Urdu",
    text: "پہلے (3 + 4) کو حل کرو، پھر باقی۔",
    expected:
      "BROKEN without isolation: operands swap AND the parens mirror — displays (4 + 3). Harmless for +, catastrophic for − or ÷. Fixed with.",
  },
  {
    n: 8,
    title: "An expression containing = and ?",
    text: "یہ حل کرو 5 - 3 = ? اور جواب بتاؤ۔",
    expected:
      "BROKEN without isolation: fully scrambled — displays ? = 3 - 5. This is the spec's own smoke test (Latin ? is neutral; it lands on the wrong side). Fixed with.",
  },
  {
    n: 9,
    title: "Urdu, expression, Urdu, expression, Urdu in one sentence",
    text: "اگر 1/4 چھوٹا ہے اور 1/3 بڑا ہے تو 3/4 > 2/3 ہوگا۔",
    expected:
      "BROKEN without isolation: the comparison swaps operands and mirrors > into < (displays 2/3 < 3/4 — mathematically equivalent by luck, still wrong text). The bare 1/4 and 1/3 are fine either way. Fixed with.",
  },
  {
    n: 10,
    title: "An expression inside an RTL list item",
    text: "قدم 2: دونوں کو 3/4 + 2/3 کی طرح لکھو۔",
    expected:
      "BROKEN without isolation: same internal swap, inside a <li>. The bare قدم 2 is fine unwrapped. Fixed with.",
    asListItem: true,
  },
  {
    n: 11,
    title: "Actual turn-1 display string from the last fraction test",
    text: TURN1_DISPLAY,
    expected:
      "Renders correctly even WITHOUT isolation — only bare fractions separated by Urdu words. Both columns should look identical. Included to show today's production strings mostly survive; the isolation is for the compound expressions above.",
  },
];

function Bubble({
  children,
  asListItem,
}: {
  children: React.ReactNode;
  asListItem?: boolean;
}) {
  // Exact tutor-bubble styling from app/page.tsx.
  return (
    <div
      dir="rtl"
      className="rounded-2xl bg-neutral-100 px-4 py-3 text-base leading-relaxed text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100"
    >
      {asListItem ? (
        <ul className="list-disc pr-5">
          <li className="whitespace-pre-line">{children}</li>
        </ul>
      ) : (
        <p className="whitespace-pre-line">{children}</p>
      )}
    </div>
  );
}

export default function BidiDebugPage() {
  requireDebugRoutes();
  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="mb-2 text-xl font-bold text-neutral-900 dark:text-neutral-100">
        /debug/bidi — SPEC 11.6 isolation test
      </h1>
      <p className="mb-6 text-sm text-neutral-600 dark:text-neutral-400">
        Left: raw text in a <code>dir=&quot;rtl&quot;</code> bubble — exactly
        how production rendered before the fix. Right: through{" "}
        <code>BidiText</code>, the component the chat now uses (
        <code>&lt;span dir=&quot;ltr&quot; class=&quot;math&quot;&gt;</code>{" "}
        around detected expressions; CSS per spec in globals.css). Wrapped
        expressions are listed under each case so detection misses are
        visible, not silent.
      </p>

      <div className="flex flex-col gap-8">
        {CASES.map((c) => (
          <div key={c.n}>
            <h2 className="mb-1 font-semibold text-neutral-900 dark:text-neutral-100">
              {c.n}. {c.title}
            </h2>
            <p className="mb-2 text-xs text-neutral-500 dark:text-neutral-400">
              {c.expected}
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div>
                <p className="mb-1 text-xs font-semibold uppercase text-red-600 dark:text-red-400">
                  without isolation
                </p>
                <Bubble asListItem={c.asListItem}>{c.text}</Bubble>
              </div>
              <div>
                <p className="mb-1 text-xs font-semibold uppercase text-green-700 dark:text-green-400">
                  with isolation
                </p>
                <Bubble asListItem={c.asListItem}>
                  <BidiText text={c.text} />
                </Bubble>
              </div>
            </div>
            <p
              dir="ltr"
              className="mt-1 text-xs text-neutral-500 dark:text-neutral-400"
            >
              wrapped: {JSON.stringify(detectExpressions(c.text))}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
