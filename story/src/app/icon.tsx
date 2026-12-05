import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Favicon: a serif Π (for Platon) in marble white on black, gold hairline. */
export default async function Icon() {
  const serif = await readFile(join(process.cwd(), "assets/cormorant-garamond-300.ttf"));
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#050505",
          borderRadius: 14,
          border: "2px solid #c9a45c",
          color: "#f4f1ea",
          fontSize: 50,
          fontFamily: "Cormorant",
          paddingBottom: 4,
        }}
      >
        Π
      </div>
    ),
    { ...size, fonts: [{ name: "Cormorant", data: serif, weight: 300, style: "normal" }] },
  );
}
