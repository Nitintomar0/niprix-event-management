import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { HeroSection } from "@/components/common/HeroSection";
import { DashboardPreview } from "@/components/common/DashboardPreview";
import { FeatureGrid } from "@/components/common/FeatureGrid";
import { ShowcaseEditorial } from "@/components/common/ShowcaseEditorial";

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col">
      <Navbar />
      <main className="flex-1">
        <HeroSection />
        <DashboardPreview />
        <FeatureGrid />
        <ShowcaseEditorial />
      </main>
      <Footer />
    </div>
  );
}
