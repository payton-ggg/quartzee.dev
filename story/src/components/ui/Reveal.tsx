/**
 * Splits text into letters or words, each with its index in --i, so CSS can
 * stagger them in (see .reveal in globals.css). Server component.
 */
export function Reveal({ text, by = "word", className }: { text: string; by?: "char" | "word"; className?: string }) {
  const parts = by === "char" ? [...text] : text.split(/(\s+)/);
  let i = 0;
  return (
    <span className={`reveal ${className ?? ""}`} aria-label={text}>
      {parts.map((p, k) =>
        /^\s+$/.test(p) ? (
          " "
        ) : (
          <span key={k} aria-hidden className="r" style={{ "--i": i++ } as React.CSSProperties}>
            {p}
          </span>
        ),
      )}
    </span>
  );
}
