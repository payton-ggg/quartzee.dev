import Heading from "./Heading";

const RESULTS = [
  ["2nd", "Ukrainian Junior Cup 2025", "Kayak four (K-4), 500 m · in memory of Olympic champion Yuliia Riabchynska"],
  ["top 15", "Juniors in Ukraine", "Kayak sprint, 500 m"],
  ["KMS", "Candidate Master of Sport", "Kayak sprint"],
];

const Sport = () => (
  <div className="w-full">
    <Heading size="text-[28cqw] md:text-[17cqw]" note="// kayak sprint, before and beside the code">
      sport
    </Heading>
    <ul>
      {RESULTS.map(([mark, title, text]) => (
        <li key={title} className="border-t border-white/10 py-6 grid gap-2 md:grid-cols-[16rem_1fr] md:items-center">
          <span className="font-display text-4xl md:text-6xl text-green-400">{mark}</span>
          <div>
            <h3 className="font-semibold text-white md:text-xl">{title}</h3>
            <p className="mt-1 text-sm md:text-base text-gray-400">{text}</p>
          </div>
        </li>
      ))}
    </ul>
  </div>
);

export default Sport;
