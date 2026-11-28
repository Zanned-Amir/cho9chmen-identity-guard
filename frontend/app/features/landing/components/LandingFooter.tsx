import { Building2, Globe, Smartphone } from "lucide-react";
import { Link } from "react-router";
import { IdentityWallpaper } from "@/components/common/IdentityWallpaper";
import { Logo } from "@/components/ui";
import { DOWNLOAD, HERO, LANDING_NAV } from "../content";

function StoreButton({
  icon: Icon,
  label,
  caption,
  to = "/install",
}: {
  icon: typeof Globe;
  label: string;
  caption: string;
  to?: string;
}) {
  return (
    <Link to={to} className="flex items-center gap-3 rounded-2xl bg-white px-5 py-3 text-primary hover:bg-orange-50">
      <Icon className="size-6" aria-hidden />
      <span className="flex flex-col leading-tight">
        <span className="text-caption text-foreground-secondary">{caption}</span>
        <span className="text-label">{label}</span>
      </span>
    </Link>
  );
}

export function LandingFooter() {
  return (
    <footer className="relative">
      {/* Download call to action, overlapping the end of the FAQ like the reference design. */}
      <div className="absolute inset-x-0 -top-[190px] z-10 px-4 sm:px-6">
        <section
          id="download"
          className="relative mx-auto flex max-w-[1280px] scroll-mt-24 flex-col gap-8 overflow-hidden rounded-[32px] bg-accent px-6 py-12 lg:flex-row lg:items-center lg:justify-between lg:px-12 lg:py-16"
        >
          <div className="relative">
            <h2 className="text-h3 text-white lg:text-h2">{DOWNLOAD.title}</h2>
            <p className="mt-3 text-body-lg text-orange-50">{DOWNLOAD.subtitle}</p>
          </div>
          <div className="relative flex shrink-0 flex-wrap gap-3">
            <StoreButton icon={Globe} label={DOWNLOAD.chrome} caption="Gratuit" to="/install#personnel" />
            <StoreButton icon={Building2} label={DOWNLOAD.chromeEnterprise} caption="Avec code entreprise" to="/install#entreprise" />
            <StoreButton icon={Smartphone} label={DOWNLOAD.android} caption={import.meta.env.VITE_ANDROID_APK_URL ? "Télécharger" : DOWNLOAD.soon} />
          </div>
        </section>
      </div>

      <div className="relative overflow-hidden bg-primary px-6 pb-8 pt-[240px] text-white lg:pt-[230px]">
        <IdentityWallpaper />
        <div className="relative mx-auto flex max-w-[1280px] flex-col items-center gap-8">
          <Logo variant="lockup" theme="white" />
          <p dir="rtl" lang="ar" className="text-h4 text-white">
            {HERO.slogan}
          </p>
          <nav aria-label="Sections" className="flex flex-wrap justify-center gap-x-8 gap-y-3 text-label">
            {LANDING_NAV.map((item) => (
              <a key={item.id} href={`/#${item.id}`} className="text-navy-100 hover:text-white">
                {item.label}
              </a>
            ))}
            <Link to="/org/auth/login" className="text-navy-100 hover:text-white">
              Console entreprise
            </Link>
            <Link to="/backoffice/auth/login" className="text-navy-100 hover:text-white">
              Administration
            </Link>
          </nav>
          <p className="w-full border-t border-white/15 pt-6 text-center text-caption text-navy-100">
            © {new Date().getFullYear()} Cho9chmen Identity Guard · TuniHack 12.0 · Piste Protection
          </p>
        </div>
      </div>
    </footer>
  );
}
