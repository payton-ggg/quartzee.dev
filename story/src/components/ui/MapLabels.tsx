import { CHAPTERS, WORLDS } from "@/content";
import { FlyTo } from "./FlyTo";

/**
 * Names and chapter links over each planet in the finale map. Rendered on
 * the server; the scene moves them into place (see MapProjector in Worlds).
 */
export function MapLabels() {
  return (
    <div className="map-labels">
      {WORLDS.map((world) => (
        <div key={world.id} className="map-label" data-world={world.id}>
          <span className="numeral">{world.numeral}</span>
          <span className="name">{world.name}</span>
          <span className="chapters">
            {world.chapters.map((c) => {
              const g = CHAPTERS.findIndex((x) => x.chapter.id === c.id);
              return (
                <FlyTo key={c.id} to={g}>
                  {String(g + 1).padStart(2, "0")} {c.title}
                </FlyTo>
              );
            })}
          </span>
        </div>
      ))}
    </div>
  );
}
