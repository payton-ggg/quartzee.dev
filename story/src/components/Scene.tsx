"use client";

import dynamic from "next/dynamic";

/**
 * The WebGL scene. Browser only: there is nothing to render on the server.
 * While it loads, the preloader (ui/Preloader) covers the page.
 */
export const Scene = dynamic(() => import("./scene/Experience"), { ssr: false });
