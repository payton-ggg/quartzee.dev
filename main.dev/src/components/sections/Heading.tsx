import { ReactNode } from "react";

// A Tovar title sized to its container. `size` sets the cqw font size.
const Heading = ({ children, size, note }: { children: ReactNode; size: string; note?: ReactNode }) => (
  <div className="[container-type:inline-size] mb-8 md:mb-12">
    <h2 className={`font-display leading-[0.95] whitespace-nowrap text-white ${size}`}>{children}</h2>
    {note && <p className="mt-3 font-mono text-xs md:text-sm text-green-400">{note}</p>}
  </div>
);

export default Heading;
