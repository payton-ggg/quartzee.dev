"use client";

import dynamic from "next/dynamic";

/** The WebGL scene. Browser only: there is nothing to render on the server. */
export const Scene = dynamic(() => import("./scene/Experience"), {
  ssr: false,
  loading: () => <div className="boot">loading…</div>,
});
