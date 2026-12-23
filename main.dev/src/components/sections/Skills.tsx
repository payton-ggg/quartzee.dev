import Heading from "./Heading";

const SKILLS = [
  { name: "core", text: "text-green-400", bg: "bg-green-400", items: ["TypeScript", "JavaScript", "Go", "SQL"] },
  { name: "frontend", text: "text-sky-400", bg: "bg-sky-400", items: ["React.js", "Next.js", "Tailwind CSS", "Zustand", "Hook Form", "Vue.js", "Context API"] },
  { name: "backend", text: "text-fuchsia-400", bg: "bg-fuchsia-400", items: ["NestJS", "Node.js", "Express.js", "REST APIs", "JWT Auth", "PostgreSQL", "MongoDB"] },
  { name: "tools", text: "text-yellow-400", bg: "bg-yellow-400", items: ["Docker", "GitHub Actions", "GCP", "Vercel", "Jest / Husky", "Chrome MV3", "ReadableStream", "Stripe", "Cloudinary", "Telegram Bot API"] },
];

const Skills = () => (
  <div className="w-full">
    <Heading size="text-[28cqw] md:text-[17cqw]" note="// what I work with">
      skills
    </Heading>
    <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4 lg:gap-4">
      {SKILLS.map((group) => (
        <div key={group.name}>
          <div data-snow className={`h-[3px] ${group.bg}`} />
          <h3 className={`font-display text-4xl lg:text-[2.6rem] mt-4 mb-5 ${group.text}`}>{group.name}</h3>
          <ul className="flex flex-wrap gap-2 lg:block lg:space-y-3">
            {group.items.map((item) => (
              <li key={item} className="flex items-center gap-3 rounded-full bg-white/5 px-3 py-1 lg:bg-transparent lg:p-0 text-sm lg:text-lg text-[#e8f1ff]">
                <span className={`hidden lg:block w-2 h-2 rounded-full ${group.bg}`} />
                {item}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  </div>
);

export default Skills;
