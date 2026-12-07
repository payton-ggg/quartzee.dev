"use client";

import dynamic from "next/dynamic";

export const Scene = dynamic(() => import("./scene/Experience"), { ssr: false });
