import { Building2, Check, Globe } from "lucide-react";
import { Link } from "react-router";
import { IdentityWallpaper } from "@/components/common/IdentityWallpaper";
import { HERO } from "../content";
import { HeroScene } from "./HeroScene";

/** Store-style download button: icon, small caption, bold label. */
function DownloadButton({
  to,
  icon: Icon,
  caption,
  label,
  tone,
}: {
  to: string;
  icon: typeof Globe;
  caption: string;
  label: string;
  tone: "dark" | "light";
}) {
  return (
    <Link
      to={to}
      className={
        tone === "dark"
          ? "flex items-center gap-3 rounded-xl bg-primary px-5 py-3 text-white transition-colors hover:bg-primary-hover"
          : "flex items-center gap-3 rounded-xl border border-border-strong bg-white px-5 py-3 text-primary transition-colors hover:bg-background-subtle"
      }
    >
      <Icon className="size-7 shrink-0" aria-hidden />
      <span className="flex flex-col leading-tight">
        <span className={`text-caption ${tone === "dark" ? "text-navy-100" : "text-foreground-secondary"}`}>{caption}</span>
        <span className="text-label">{label}</span>
      </span>
    </Link>
  );
}

export function LandingHero() {
  return (
    <section id="hero" className="relative overflow-hidden px-6 pb-20 pt-12 lg:pb-24 lg:pt-20">
      <IdentityWallpaper tone="light" fadeLeft className="hidden lg:block" />
      {/* Soft brand glow behind the product scene */}
      <div
        aria-hidden
        className="pointer-events-none absolute -right-40 top-10 hidden size-[720px] rounded-full bg-[radial-gradient(circle_at_center,rgba(245,130,25,0.18),rgba(13,40,83,0.10)_45%,transparent_70%)] blur-2xl lg:block"
      />
      <div className="relative mx-auto flex max-w-[1280px] flex-col gap-14 lg:flex-row lg:items-center lg:justify-between lg:gap-12">
        <div className="flex max-w-[600px] flex-1 flex-col gap-7">
          <span className="flex w-fit items-center gap-2 rounded-full border border-border-subtle bg-white py-1 pe-3 ps-1 shadow-sm">
            <span className="text-overline rounded-full bg-accent px-2.5 py-0.5 text-white">{HERO.badge.toUpperCase()}</span>
            <span className="text-body-sm text-foreground-secondary">{HERO.badgeText}</span>
          </span>
          <h1 className="text-h2 text-primary lg:text-display">
            {HERO.titleStart} <span className="text-accent-text">{HERO.titleAccent}</span>
          </h1>
          <p className="text-body-lg text-foreground-secondary">{HERO.subtitle}</p>
          <div className="flex flex-wrap items-center gap-3">
            <DownloadButton to="/install#personnel" icon={Globe} caption="Gratuit · Chrome" label="Extension Personnel" tone="dark" />
            <DownloadButton to="/install#entreprise" icon={Building2} caption="Avec code entreprise" label="Extension Entreprise" tone="light" />
          </div>
          <a href="#how-it-works" className="text-button w-fit text-primary underline-offset-4 hover:underline">
            {HERO.secondaryCta} →
          </a>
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
