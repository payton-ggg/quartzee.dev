import { CHAPTERS } from "@/content";
import { CHAPTER_KEYS, KEYFRAMES, chapterStation } from "@/lib/path";
import { Banner } from "./Banner";
import { Book } from "./Book";
import { Easel } from "./Easel";
import { Projection } from "./Projection";

export function Exhibits() {
  return (
    <>
      {CHAPTERS.map(({ world, chapter }, g) => {
        const n = chapterStation(world, chapter);
        const props = { world, chapter, index: g };
        if (!n) return null;
        if (n.kind === "book") return <Book key={chapter.id} {...props} book={n} />;
        const camera = KEYFRAMES[CHAPTER_KEYS[g].a].pos;
        if (world.hall === "sport") return <Banner key={chapter.id} {...props} n={n} camera={camera} />;
        if (world.hall === "code") return <Projection key={chapter.id} {...props} n={n} />;
        return <Easel key={chapter.id} {...props} n={n} camera={camera} />;
      })}
    </>
  );
}
