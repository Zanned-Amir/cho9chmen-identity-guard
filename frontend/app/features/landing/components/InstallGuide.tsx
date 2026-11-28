import { useEffect } from "react";
import { Building2, Download, Monitor, Puzzle, Smartphone, ToggleRight, Upload } from "lucide-react";
import { Link, useLocation } from "react-router";
import { LandingHeader } from "./LandingHeader";

const EXTENSION_ZIP = "/downloads/cho9chmen-extension.zip";
const ENTERPRISE_ZIP = "/downloads/cho9chmen-extension-entreprise.zip";
const ANDROID_APK = import.meta.env.VITE_ANDROID_APK_URL as string | undefined;

// Chrome installs extensions from outside the Web Store only through "Load unpacked" in developer mode.
const STEPS = [
  {
    icon: Download,
    title: "Téléchargez et décompressez",
    body: "Ouvrez le fichier cho9chmen-extension.zip et extrayez-le : vous obtenez un dossier « cho9chmen-extension ».",
  },
  {
    icon: Puzzle,
    title: "Ouvrez les extensions de Chrome",
    body: "Dans la barre d'adresse, tapez chrome://extensions puis Entrée (fonctionne aussi dans Edge et Brave).",
  },
  {
    icon: ToggleRight,
    title: "Activez le « Mode développeur »",
    body: "L'interrupteur se trouve en haut à droite de la page des extensions.",
  },
  {
    icon: Upload,
    title: "« Charger l'extension non empaquetée »",
    body: "Choisissez le dossier « cho9chmen-extension ». Épinglez ensuite Cho9chmen depuis l'icône puzzle.",
  },
];

export function InstallGuide() {
  const { hash } = useLocation();
  // The page scrolls inside its own container, so /install#entreprise needs a nudge after client-side navigation.
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
  }, [hash]);

  return (
    <div className="h-screen overflow-y-auto overflow-x-clip bg-background">
      <LandingHeader />
      <main className="mx-auto max-w-[1100px] px-6 py-14 lg:py-20">
        <span className="text-overline text-accent-text">INSTALLATION</span>
        <h1 className="mt-3 text-h3 text-primary lg:text-h2">Installer Cho9chmen sur votre ordinateur</h1>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="#personnel" className="text-label rounded-full bg-navy-50 px-4 py-2 text-primary hover:bg-navy-100">
            Pour moi : extension Personnel
          </a>
          <a href="#entreprise" className="text-label rounded-full bg-navy-50 px-4 py-2 text-primary hover:bg-navy-100">
            Mon entreprise m'a donné un code : extension Entreprise
          </a>
        </div>
        <p className="mt-4 max-w-[720px] text-body-lg text-foreground-secondary">
          Extension pour Chrome sur ordinateur. Elle est connectée au service Cho9chmen et fonctionne tout de suite, sans
          compte. En attendant sa publication sur le Chrome Web Store, l'installation se fait en une minute.
        </p>

        <div className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <section id="personnel" className="flex scroll-mt-24 flex-col rounded-3xl bg-primary p-8 text-white">
            <Monitor className="size-8 text-orange-300" aria-hidden />
            <h2 className="mt-6 text-h4">Extension Chrome · Personnel</h2>
            <p className="mt-2 text-body text-navy-100">
              Protection légère : les vrais sites de chaque marque, les fausses pages confirmées par notre équipe et nos règles. Seules l'adresse et le titre d'une page sont vérifiés.
            </p>
            <a
              href={EXTENSION_ZIP}
              download
              className="text-button mt-8 flex w-fit items-center gap-2 rounded-full bg-accent px-7 py-3.5 text-white hover:bg-accent-hover"
            >
              <Download className="size-5" aria-hidden />
              Télécharger l'extension Personnel (.zip)
            </a>
            <p className="mt-4 text-caption text-navy-100">
              Rien de ce que vous tapez ne quitte votre ordinateur. Aucun historique de navigation n'est conservé.
            </p>
          </section>

          <ol className="flex flex-col divide-y divide-border-subtle rounded-3xl border border-border-subtle bg-white">
            {STEPS.map((step, index) => (
              <li key={step.title} className="flex gap-4 p-6">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-navy-50 text-label text-primary">
                  {index + 1}
                </span>
                <div>
                  <h3 className="flex items-center gap-2 text-label text-foreground">
                    <step.icon className="size-4 text-primary" aria-hidden />
                    {step.title}
                  </h3>
                  <p className="mt-1 text-body-sm text-foreground-secondary">{step.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>

        <section id="entreprise" className="mt-6 flex scroll-mt-24 flex-col gap-4 rounded-3xl border border-primary/20 bg-white p-6 sm:flex-row sm:items-center sm:justify-between lg:p-8">
          <div className="flex items-start gap-4">
            <Building2 className="mt-1 size-6 shrink-0 text-primary" aria-hidden />
            <div>
              <h2 className="text-h4 text-foreground">Extension Chrome · Entreprise</h2>
              <p className="mt-1 max-w-[640px] text-body-sm text-foreground-secondary">
                Protection complète, avec l'analyse des pages inconnues par l'IA. Tant que le code d'entreprise n'est pas
                saisi, la navigation est bloquée. Le code est envoyé par votre équipe informatique (e-mail ou application
                Cho9chmen), ou installé automatiquement par la politique Chrome Enterprise.
              </p>
            </div>
          </div>
          <a
            href={ENTERPRISE_ZIP}
            download
            className="text-button flex shrink-0 items-center justify-center gap-2 rounded-full bg-primary px-6 py-3 text-white hover:bg-primary-hover"
          >
            <Download className="size-4" aria-hidden />
            Version Entreprise (.zip)
          </a>
        </section>

        <section className="mt-6 flex flex-col gap-4 rounded-3xl border border-border-subtle bg-background-subtle p-6 sm:flex-row sm:items-center sm:justify-between lg:p-8">
          <div className="flex items-start gap-4">
            <Smartphone className="mt-1 size-6 shrink-0 text-primary" aria-hidden />
            <div>
              <h2 className="text-h4 text-foreground">Sur Android</h2>
              <p className="mt-1 text-body-sm text-foreground-secondary">
                Pour les membres d'une entreprise : recevez une alerte quand une fausse page imite vos pages de connexion.
              </p>
            </div>
          </div>
          {ANDROID_APK ? (
            <a
              href={ANDROID_APK}
              className="text-button shrink-0 rounded-full border border-border-strong bg-white px-6 py-3 text-center text-primary hover:bg-background"
            >
              Télécharger l'APK
            </a>
          ) : (
            <span className="text-label shrink-0 text-foreground-muted">Bientôt</span>
          )}
        </section>

        <p className="mt-10 text-body-sm text-foreground-secondary">
          Une entreprise ?{" "}
          <Link to="/org/auth/login" className="text-accent-text underline-offset-4 hover:underline">
            Ouvrez la console entreprise
          </Link>{" "}
          pour obtenir le code d'inscription de vos postes.
        </p>
      </main>
    </div>
  );
}
