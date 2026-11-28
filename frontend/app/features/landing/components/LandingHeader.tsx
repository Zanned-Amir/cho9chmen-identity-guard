import { Menu, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import { Logo } from "@/components/ui";
import { LANDING_NAV } from "../content";

export function LandingHeader() {
  const [isOpen, setIsOpen] = useState(false);

  const links = LANDING_NAV.map((item) => (
    <a
      key={item.id}
      href={`#${item.id}`}
      onClick={() => setIsOpen(false)}
      className="text-label text-foreground transition-colors hover:text-accent-text"
    >
      {item.label}
    </a>
  ));

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-12">
      <div className="mx-auto flex h-18 max-w-[1280px] items-center justify-between gap-4">
        <Link to="/" aria-label="Cho9chmen Identity Guard" className="shrink-0">
          <Logo variant="lockup" className="h-10" />
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-8 lg:flex">
          {links}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <Link to="/org/auth/login" className="text-label text-primary hover:text-accent-text">
            Console entreprise
          </Link>
          <a href="#download" className="text-button rounded-full bg-accent px-5 py-3 text-white transition-colors hover:bg-accent-hover">
            Installer
          </a>
        </div>
        <button
          type="button"
          aria-expanded={isOpen}
          aria-controls="landing-mobile-menu"
          aria-label={isOpen ? "Fermer le menu" : "Ouvrir le menu"}
          onClick={() => setIsOpen((open) => !open)}
          className="grid size-10 place-items-center rounded-full text-primary hover:bg-background-subtle lg:hidden"
        >
          {isOpen ? <X className="size-6" aria-hidden /> : <Menu className="size-6" aria-hidden />}
        </button>
      </div>
      {isOpen && (
        <div id="landing-mobile-menu" className="mx-auto flex max-w-[1280px] flex-col gap-4 border-t border-border-subtle py-5 lg:hidden">
          <nav aria-label="Sections" className="flex flex-col gap-4">
            {links}
          </nav>
          <Link to="/org/auth/login" className="text-label text-primary">
            Console entreprise
          </Link>
          <a href="#download" onClick={() => setIsOpen(false)} className="text-button rounded-full bg-accent px-5 py-3 text-center text-white">
            Installer
          </a>
        </div>
      )}
    </header>
  );
}
