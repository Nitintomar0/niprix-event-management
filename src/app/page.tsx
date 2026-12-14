import type { Metadata } from "next";
import { HomeNavbar } from "@/components/home/HomeNavbar";
import { HomeHero } from "@/components/home/HomeHero";
import { AboutNiprix } from "@/components/home/AboutNiprix";
import { FeatureShowcase } from "@/components/home/FeatureShowcase";
import { HowItWorks } from "@/components/home/HowItWorks";
import { PlatformMetrics } from "@/components/home/PlatformMetrics";
import { TrustSection } from "@/components/home/TrustSection";
import { FinalCTA } from "@/components/home/FinalCTA";
import { HomeFooter } from "@/components/home/HomeFooter";

export const metadata: Metadata = {
  title: "NIPRIX Event Management — Plan, Manage & Deliver Extraordinary Events",
  description:
    "Create tailored event landing pages, build dynamic registration forms, configure free ticket categories, and manage participant rosters from one calm organizer workspace.",
};

export default function HomePage() {
  return (
    <div className="niprix-luxury-home flex min-h-dvh flex-col overflow-x-clip">
      <HomeNavbar />
      <main className="flex-1">
        <HomeHero />
        <AboutNiprix />
        <FeatureShowcase />
        <HowItWorks />
        <PlatformMetrics />
        <TrustSection />
        <FinalCTA />
      </main>
      <HomeFooter />
    </div>
  );
}
