import { useCallback, useEffect, useState } from "react";

// Tracks which section is in view during native page scroll.
export function useScrollSpy(sectionIds: string[]) {
  const [currentSection, setCurrentSection] = useState(0);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const update = () => {
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      const ratio = maxScroll > 0 ? window.scrollY / maxScroll : 0;
      setProgress(Math.min(100, Math.max(0, ratio * 100)));

      // Active section: the last one whose top has passed the viewport middle
      const middle = window.innerHeight / 2;
      let active = 0;
      sectionIds.forEach((id, index) => {
        const element = document.getElementById(id);
        if (element && element.getBoundingClientRect().top <= middle) {
          active = index;
        }
      });
      // A short last section may never reach the middle
      if (maxScroll > 0 && ratio >= 0.995) active = sectionIds.length - 1;
      setCurrentSection(active);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    // Section heights change after load (Telegram feed, expanded projects)
    const observer = new ResizeObserver(update);
    observer.observe(document.body);

    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      observer.disconnect();
    };
  }, [sectionIds]);

  const goToSection = useCallback(
    (index: number) => {
      document
        .getElementById(sectionIds[index])
        ?.scrollIntoView({ behavior: "smooth" });
    },
    [sectionIds],
  );

  return { currentSection, progress, goToSection };
}
