import { ArrowRight, Check } from "lucide-react";
import { IdentityWallpaper } from "@/components/common/IdentityWallpaper";
import { HERO } from "../content";
import { HeroScene } from "./HeroScene";

export function LandingHero() {
  return (
    <section id="hero" className="relative overflow-hidden px-6 pb-20 pt-12 lg:pb-24 lg:pt-20">
      <IdentityWallpaper tone="light" fadeLeft className="hidden lg:block" />
      <div className="relative mx-auto flex max-w-[1280px] flex-col gap-14 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <div className="flex max-w-[600px] flex-1 flex-col gap-7">
          <span className="text-overline flex items-center gap-2 text-accent-text">
            <span className="size-1.5 rounded-full bg-accent" aria-hidden />
            {HERO.eyebrow.toUpperCase()}
          </span>
          <h1 className="text-h2 text-primary lg:text-display">
            {HERO.titleStart} <span className="text-accent-text">{HERO.titleAccent}</span>
          </h1>
          <p className="text-body-lg text-foreground-secondary">{HERO.subtitle}</p>
          <div className="flex flex-wrap items-center gap-3">
            <a
              href="#download"
              className="text-button inline-flex items-center gap-2 rounded-full bg-accent px-7 py-4 text-white transition-colors hover:bg-accent-hover"
            >
              {HERO.primaryCta}
              <ArrowRight className="size-4" aria-hidden />
            </a>
            <a href="#how-it-works" className="text-button rounded-full px-5 py-4 text-primary underline-offset-4 hover:underline">
              {HERO.secondaryCta}
            </a>
          </div>
          <ul className="flex flex-col gap-2 border-t border-border-subtle pt-6">
            {HERO.promises.map((promise) => (
              <li key={promise} className="flex items-center gap-2.5 text-body-sm text-foreground-secondary">
                <Check className="size-4 shrink-0 text-success" aria-hidden />
                {promise}
              </li>
            ))}
          </ul>
        </div>
        <div className="w-full flex-1 lg:pl-6">
          <HeroScene />
        </div>
      </div>
    </section>
  );
}
