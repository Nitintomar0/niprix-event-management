import type { Metadata } from "next";
import { DM_Sans, Instrument_Serif, Manrope } from "next/font/google";
import { AnimationProvider } from "@/providers/AnimationProvider";
import "./globals.css";

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-dm-sans",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const instrumentSerif = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "NIPRIX Event Management — Event Management & Registration Platform",
    template: "%s | NIPRIX Event Management",
  },
  description:
    "Editorial event management, branded attendee experiences, and organizer operations for NIPRIX Event Management.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${manrope.variable} ${instrumentSerif.variable} antialiased`}
    >
      <body className="min-h-dvh flex flex-col bg-canvas text-foreground selection:bg-cobalt-100 selection:text-ink-950">
        <AnimationProvider>{children}</AnimationProvider>
      </body>
    </html>
  );
}
