type Message = {
  id: string;
  sender: "student" | "tutor";
  text: string;
};

const messages: Message[] = [
  {
    id: "1",
    sender: "tutor",
    text: "السلام علیکم! بتاؤ، آج کیا سیکھنا ہے؟",
  },
  {
    id: "2",
    sender: "student",
    text: "sir photosynthesis kya hota hai",
  },
  {
    id: "3",
    sender: "tutor",
    text: "اچھا سوال۔ دیکھو، جیسے تمہیں روٹی سے energy ملتی ہے، ویسے ہی پودا اپنا کھانا خود بناتا ہے۔ اس عمل کو photosynthesis کہتے ہیں، یعنی دھوپ سے کھانا بنانا۔ تمہارے خیال میں پودے کو کھانا بنانے کے لیے کس چیز کی ضرورت ہوگی؟",
  },
];

export default function Home() {
  return (
    <div className="mx-auto flex h-dvh w-full max-w-md flex-col bg-white dark:bg-neutral-950">
      <header className="shrink-0 border-b border-neutral-200 p-4 text-center dark:border-neutral-800">
        <h1 className="text-lg font-semibold text-neutral-900 dark:text-neutral-100">
          اردو ٹیوٹر
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-3">
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${
                message.sender === "student" ? "justify-end" : "justify-start"
              }`}
            >
              <p
                dir="rtl"
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-base leading-relaxed ${
                  message.sender === "student"
                    ? "bg-blue-600 text-white"
                    : "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100"
                }`}
              >
                {message.text}
              </p>
            </div>
          ))}
        </div>
      </div>

      <form className="flex shrink-0 items-center gap-2 border-t border-neutral-200 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] dark:border-neutral-800">
        <input
          type="text"
          dir="rtl"
          placeholder="اپنا سوال یہاں لکھیں..."
          className="h-11 flex-1 rounded-full border border-neutral-300 px-4 text-base text-neutral-900 outline-none focus:border-blue-600 dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
        />
        <button
          type="submit"
          aria-label="بھیجیں"
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white"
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
