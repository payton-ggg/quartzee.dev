import Snowman from "../ui/Snowman";

const LINKS = [
  ["github @payton-ggg", "https://github.com/payton-ggg"],
  ["linkedin", "https://www.linkedin.com/in/marynych-platon-0b0407291/"],
  ["telegram @quartzee", "https://t.me/quartzee"],
  ["story.platon.best ↗", "https://story.platon.best/"],
];

const FIELD =
  "w-full bg-transparent border-b-2 border-[#0b0d0e] py-3 text-[#0b0d0e] placeholder:text-green-900 focus:outline-none focus:border-white";

const Contact = () => (
  <div className="w-full text-[#0b0d0e]">
    <div className="[container-type:inline-size] relative">
      <h2 className="font-display text-[26cqw] leading-[0.82]">
        reach
        <br />
        out
      </h2>
      <Snowman className="absolute right-[6cqw] bottom-0 w-[17cqw]" />
    </div>

    <div className="mt-10 md:mt-16 grid gap-10 lg:grid-cols-2">
      <div>
        <a href="mailto:platonmarynych@gmail.com" className="font-semibold text-xl sm:text-3xl xl:text-4xl break-all hover:underline">
          platonmarynych@gmail.com
        </a>
        <ul className="mt-5 space-y-2 font-mono text-sm">
          {LINKS.map(([label, href]) => (
            <li key={href}>
              <a href={href} target="_blank" rel="noopener noreferrer" className="hover:underline">
                {label}
              </a>
            </li>
          ))}
          <li>Kyiv / UTC+2</li>
        </ul>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          alert("Message sent! Thanks for reaching out.");
        }}
        className="space-y-4"
      >
        <input required type="text" aria-label="name" placeholder="your name" className={FIELD} />
        <input required type="email" aria-label="email" placeholder="your@email.com" className={FIELD} />
        <textarea required rows={2} aria-label="message" placeholder="let's build something scalable..." className={`${FIELD} resize-none`} />
        <button type="submit" className="w-full rounded-full bg-[#0b0d0e] py-4 font-semibold text-green-400 hover:text-white">
          send transmission →
        </button>
      </form>
    </div>

    <p className="mt-12 font-mono text-xs">platon marynych © {new Date().getFullYear()}</p>
  </div>
);

export default Contact;
