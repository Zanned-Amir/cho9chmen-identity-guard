import { LandingAudiences } from "./LandingAudiences";
import { LandingFaq } from "./LandingFaq";
import { LandingAnatomy } from "./LandingAnatomy";
import { LandingFooter } from "./LandingFooter";
import { LandingHeader } from "./LandingHeader";
import { LandingHero } from "./LandingHero";
import { LandingHowItWorks } from "./LandingHowItWorks";
import { LandingPricing } from "./LandingPricing";

export function LandingContent() {
  // app.css pins html/body to the viewport, so each layout scrolls its own container.
  return (
    <div className="h-screen overflow-y-auto overflow-x-clip scroll-smooth bg-background">
      <LandingHeader />
      <main>
        <LandingHero />
        <LandingAnatomy />
        <LandingHowItWorks />
        <LandingAudiences />
        <LandingPricing />
        <LandingFaq />
      </main>
      <LandingFooter />
    </div>
  );
}
