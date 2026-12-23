import { useEffect } from "react";

const SEO_TITLE = "Platon Marynych (Платон Маринич) — Full Stack Engineer | platon.best";

const TITLE_FRAMES = [
  "Platon Marynych (Платон Маринич) — Full Stack Engineer | platon.best",
  "Platon Marynych (Платон Маринич) — quartzee ★ dev | platon.best",
];

const AnimatedTitle = () => {
  useEffect(() => {
    document.title = SEO_TITLE;

    let frameIdx = 0;
    const interval = setInterval(() => {
      if (document.visibilityState === "hidden") {
        document.title = SEO_TITLE;
        return;
      }
      frameIdx = (frameIdx + 1) % TITLE_FRAMES.length;
      document.title = TITLE_FRAMES[frameIdx];
    }, 2400);

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        document.title = SEO_TITLE;
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      document.title = SEO_TITLE;
    };
  }, []);

  return <></>;
};

export default AnimatedTitle;
