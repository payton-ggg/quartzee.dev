import { CurrentlyPlaying } from "../widgets";
import Snowman from "../ui/Snowman";

const CAPABILITIES = [
  ["01", "Streaming & extensions", "Chrome MV3, ReadableStream & Service Workers", "text-green-400"],
  ["02", "AI CRM & realtime sync", "NLP intent recognition & omnichannel WebSockets", "text-sky-400"],
  ["03", "High-load web apps", "Next.js Middleware, custom CMS & caching", "text-green-400"],
  ["04", "Migrations & cloud", "Vue to React, Go microservices & GCP", "text-yellow-400"],
];

const NAV = ["skills", "experience", "transmissions", "contact"];

const About = () => (
  <div className="w-full">
    <header className="flex items-center justify-between">
      <span className="font-display text-4xl md:text-5xl text-green-400">pm.</span>
      <nav aria-label="Section Navigation" className="hidden md:flex gap-10 font-mono text-sm text-gray-400 md:mr-36">
        {NAV.map((id) => (
          <a key={id} href={`#${id}`} className="hover:text-green-400 transition-colors">
            {id}
          </a>
        ))}
      </nav>
    </header>

    <p className="mt-8 flex items-center gap-2 font-mono text-xs md:text-base text-green-400">
      <span className="shrink-0 w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse" />
      available for work — full stack engineer · 5+ years exp
    </p>

    <div className="[container-type:inline-size] mt-6 md:mt-10">
      <h1 className="font-display text-white">
        <span className="block text-[25.4cqw] leading-[0.82]">platon</span>{" "}
        <span className="block text-[14.8cqw] leading-[1.05] text-green-400">marynych</span>
        <span className="sr-only"> — Платон Маринич (Маринич Платон), Full Stack Engineer</span>
      </h1>
      <div className="relative mt-5">
        <div data-snow="full" className="h-px w-full bg-[#e8f1ff]" />
        <Snowman className="absolute right-0 bottom-0 w-[10cqw]" />
      </div>
    </div>

    <div className="mt-10 md:mt-14 grid gap-10 lg:grid-cols-12">
      <div className="lg:col-span-5">
        <p className="text-lg md:text-2xl leading-snug text-[#e8f1ff]">
          I design and build production-ready web apps for e-commerce, SaaS, content platforms and startups.
        </p>
        <p className="mt-4 text-sm md:text-base text-gray-400">
          Strong focus on frontend architecture (React / Next.js / TypeScript), scalable backend APIs
          (NestJS / Go / PostgreSQL), performance and developer experience.
        </p>
        <CurrentlyPlaying />
      </div>

      <ol className="lg:col-span-7 grid sm:grid-cols-2 gap-x-6 gap-y-8 content-start">
        {CAPABILITIES.map(([num, title, text, color]) => (
          <li key={num} data-snow className="border-t border-white/10 pt-5 flex gap-4">
            <span className={`font-display text-3xl ${color}`}>{num}</span>
            <div>
              <h3 className="font-semibold text-white md:text-lg">{title}</h3>
              <p className="mt-1 text-xs md:text-sm text-gray-400">{text}</p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  </div>
);

export default About;
