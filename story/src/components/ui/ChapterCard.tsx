import type { Chapter, World } from "@/content/journey";

/** Restrained, museum-label style text that sits next to a chapter photo. */
export function ChapterCard({ chapter, world, index }: { chapter: Chapter; world: World; index: number }) {
  return (
    <article className="chapter">
      <p className="chapter-meta">
        <span className="numeral">{String(index + 1).padStart(2, "0")}</span>
        <span>
          {world.numeral} · {world.name}
        </span>
      </p>
      <h2 className="chapter-title">{chapter.title}</h2>
      <p className="chapter-years">{chapter.years}</p>
      <p className="chapter-body">{chapter.body}</p>
    </article>
  );
}
