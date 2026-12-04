import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Favicon: a neon Greek Π (for Platon) on the night sky. */
export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#05010d",
          borderRadius: 14,
          border: "3px solid #ff2fd6",
          color: "#ffd23f",
          fontSize: 44,
          fontWeight: 900,
        }}
      >
        Π
      </div>
    ),
    size,
  );
}
