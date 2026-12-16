import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { COPY, PERSON, SITE, hostOf } from "@/content";

export const alt = SITE.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const serif = await readFile(
    join(process.cwd(), "assets/cormorant-garamond-300.ttf"),
  );
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        background: "#050505",
        color: "#ecebe6",
        fontFamily: "Cormorant",
      }}
    >
      <div
        style={{
          position: "absolute",
          right: -210,
          top: 55,
          width: 520,
          height: 520,
          borderRadius: 260,
          background:
            "radial-gradient(circle at 72% 30%, #f1eee8 0px, #c9c5bc 150px, #5a5751 270px, #121211 350px, #060606 420px)",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 90,
          top: 0,
          bottom: 0,
          maxWidth: 740,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
        }}
      >
        <div
          style={{
            display: "flex",
            fontSize: 22,
            letterSpacing: 6,
            color: "#c9a45c",
          }}
        >
          {PERSON.fullName.toUpperCase()} · {COPY.ogTagline.toUpperCase()}
        </div>
        <div
          style={{
            display: "flex",
            fontSize: 170,
            letterSpacing: 30,
            lineHeight: 1,
            marginTop: 24,
          }}
        >
          {PERSON.displayName}
        </div>
        <div
          style={{
            display: "flex",
            width: 120,
            height: 1,
            background: "#c9a45c",
            marginTop: 36,
          }}
        />
        <div
          style={{
            display: "flex",
            fontSize: 30,
            letterSpacing: 4,
            color: "rgba(236,235,230,0.6)",
            marginTop: 30,
          }}
        >
          {hostOf(SITE.url)}
        </div>
      </div>
    </div>,
    {
      ...size,
      fonts: [{ name: "Cormorant", data: serif, weight: 300, style: "normal" }],
    },
  );
}
