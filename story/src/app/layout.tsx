import type { Metadata, Viewport } from "next";
import { Cinzel, Space_Mono } from "next/font/google";
import "lenis/dist/lenis.css";
import "./globals.css";

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["400", "700", "900"],
});

const mono = Space_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  weight: ["400", "700"],
});

export const metadata: Metadata = {
  title: "Platon — a journey through the seven spheres",
  description: "The story of Platon, told as a cosmos you fly through.",
  metadataBase: new URL("https://story.platon.best"),
};

export const viewport: Viewport = {
  themeColor: "#05010d",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${cinzel.variable} ${mono.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
