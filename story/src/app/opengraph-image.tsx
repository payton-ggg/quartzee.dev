import { ImageResponse } from "next/og";
import { SITE } from "@/content/site";

export const alt = SITE.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Social preview: a synthwave horizon with the striped retro sun. */
export default function OpengraphImage() {
  const stripes = [0, 1, 2, 3, 4, 5];
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
          background: "linear-gradient(180deg, #05010d 0%, #1a0533 55%, #4a0a4a 100%)",
          color: "#f3e9ff",
        }}
      >
        {/* retro sun */}
        <div
          style={{
            position: "absolute",
            top: 120,
            width: 420,
            height: 420,
            borderRadius: 210,
            display: "flex",
            flexDirection: "column",
            justifyContent: "flex-end",
            overflow: "hidden",
            background: "linear-gradient(180deg, #ffd23f 0%, #ff8a3d 45%, #ff2fd6 100%)",
            opacity: 0.85,
          }}
        >
          {stripes.map((i) => (
            <div
              key={i}
              style={{ height: 8 + i * 3, marginBottom: 14, background: "#2a0638" }}
            />
          ))}
        </div>
        {/* grid floor */}
        <div
          style={{
            position: "absolute",
            bottom: 0,
            left: 0,
            right: 0,
            height: 170,
            display: "flex",
            borderTop: "2px solid #ff2fd6",
            backgroundColor: "#14021f",
            backgroundImage:
              "repeating-linear-gradient(90deg, transparent 0 58px, rgba(255,47,214,0.55) 58px 60px)",
          }}
        />
        <div
          style={{
            display: "flex",
            fontSize: 22,
            letterSpacing: 10,
            color: "#22e6ff",
            textTransform: "uppercase",
            marginTop: 40,
          }}
        >
          a journey through the seven spheres
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 190,
            fontWeight: 900,
            letterSpacing: 24,
            lineHeight: 1,
            marginTop: 16,
            textShadow: "0 0 40px rgba(255,47,214,0.8)",
          }}
        >
          PLATON
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 24,
            letterSpacing: 8,
            color: "#d9c8f5",
            textTransform: "uppercase",
            marginTop: 20,
          }}
        >
          story.platon.best
        </div>
      </div>
    ),
    size,
  );
}
