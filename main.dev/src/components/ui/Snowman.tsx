const Snowman = ({ className = "" }: { className?: string }) => (
  <svg data-snowman viewBox="0 0 120 150" aria-hidden="true" className={className}>
    <path d="M40 72 12 52m8 6-10 3M80 72l28-20m-8 6 10 3" stroke="#8a5a33" strokeWidth="3" strokeLinecap="round" />
    <circle cx="60" cy="118" r="32" fill="#e8f1ff" />
    <circle cx="60" cy="72" r="24" fill="#e8f1ff" />
    <circle cx="60" cy="36" r="18" fill="#e8f1ff" />
    <circle cx="54" cy="32" r="2.6" fill="#0b0d0e" />
    <circle cx="66" cy="32" r="2.6" fill="#0b0d0e" />
    <path d="m60 37 24 4-24 3z" fill="#ff8a2a" />
  </svg>
);

export default Snowman;
