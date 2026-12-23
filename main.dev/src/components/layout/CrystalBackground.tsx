import { useEffect, useRef } from "react";

const CrystalBackground = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let cancelled = false;
    // three.js is heavy, so it loads after the page is already readable
    import("./crystalScene").then(({ startCrystal }) => {
      if (!cancelled && canvasRef.current) stop = startCrystal(canvasRef.current);
    });
    return () => {
      cancelled = true;
      stop?.();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 w-full h-full pointer-events-none z-0 opacity-40 max-md:opacity-25"
    />
  );
};

export default CrystalBackground;
