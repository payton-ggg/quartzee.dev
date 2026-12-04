import type { Sphere } from "@/content/journey";

/** Hologram card shown in 3D space next to a sphere. */
export function ChapterCard({ sphere }: { sphere: Sphere }) {
  return (
    <article
      className="holo"
      style={{ "--c": sphere.colorA, "--c2": sphere.colorB } as React.CSSProperties}
    >
      <header className="holo-head">
        <span className="holo-numeral">{sphere.numeral}</span>
        <div>
          <p className="holo-kicker">
            {sphere.deity} · {sphere.classical}
          </p>
          <h2 className="holo-title">{sphere.title}</h2>
        </div>
      </header>
      <div className="holo-photo">
        <span>photo · coming soon</span>
      </div>
      <p className="holo-years">{sphere.years}</p>
      <p className="holo-body">{sphere.body}</p>
      {sphere.satellites.length > 0 && (
        <ul className="holo-sats">
          {sphere.satellites.map((s) => (
            <li key={s.name}>◦ {s.name}</li>
          ))}
        </ul>
      )}
    </article>
  );
}
