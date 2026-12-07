// a Π raised as a portico, the moon of the rotunda's oculus between its columns
export function Mark({ size = 30, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <g fill="currentColor">
        <rect x="9" y="12" width="46" height="6" />
        <rect x="12.5" y="20" width="13" height="2.6" />
        <rect x="38.5" y="20" width="13" height="2.6" />
        <rect x="15" y="22.6" width="8" height="26.8" />
        <rect x="41" y="22.6" width="8" height="26.8" />
        <rect x="12.5" y="49.4" width="13" height="2.6" />
        <rect x="38.5" y="49.4" width="13" height="2.6" />
        <rect x="7" y="53.5" width="50" height="3.5" />
      </g>
      <circle cx="32" cy="35" r="5.2" fill="var(--gold, #c9a45c)" />
    </svg>
  );
}
