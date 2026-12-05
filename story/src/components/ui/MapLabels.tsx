"use client";

import { CHAPTERS, WORLDS } from "@/content/journey";
import { mapLabelEls } from "@/lib/mapLabels";
import { flyToChapter, useStory } from "@/lib/store";

/** Names and chapter links over each planet in the finale map. */
export function MapLabels() {
  const overview = useStory((s) => s.overview);
  return (
    <div className="map-labels" aria-hidden={!overview}>
      {WORLDS.map((world) => (
        <div
          key={world.id}
          ref={(el) => {
            if (el) mapLabelEls.set(world.id, el);
            else mapLabelEls.delete(world.id);
          }}
          className={`map-label ${overview ? "is-on" : ""}`}
        >
          <span className="numeral">{world.numeral}</span>
          <span className="name">{world.name}</span>
          <span className="chapters">
            {world.chapters.map((c) => {
              const g = CHAPTERS.findIndex((x) => x.chapter.id === c.id);
              return (
                <button key={c.id} tabIndex={overview ? 0 : -1} onClick={() => flyToChapter(g)}>
                  {String(g + 1).padStart(2, "0")} {c.title}
                </button>
              );
            })}
          </span>
        </div>
      ))}
    </div>
  );
}
