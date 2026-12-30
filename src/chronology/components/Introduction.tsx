import { useState } from "react";
import { ArrowRight, Check, ChevronDown, Download, FolderOpen, FileText, FlaskConical, Globe, Lock, Sparkles } from "lucide-react";
import { SmallScreenNotice } from "@/chronology/components/SmallScreenNotice";
import { PREMIUM_URL } from "@/lib/links";

interface Props {
  /** True when a chronology is already on screen (entered or imported). */
  hasData: boolean;
  onStart: () => void;
  onSample: () => void;
  onSkip: () => void;
  /** Opens the file picker to load a previously saved CSV. */
  onOpen: () => void;
  /** Set while the "best viewed on a larger screen" line has not been dismissed. */
  onDismissNotice?: (() => void) | undefined;
}

const OUTPUTS = [
  { icon: <FileText size={18} />, name: "One-page PDF", desc: "For meetings and reviews" },
  { icon: <Globe size={18} />, name: "Detailed HTML", desc: "Searchable, works offline" },
  { icon: <Download size={18} />, name: "CSV to keep", desc: "Reopen and edit it later" },
];

/** Made-up events for the illustration beside the intro. The colours are only there to tell the dots apart. */
const EXAMPLE = [
  { year: "2018", label: "Starts primary school", color: "var(--cat-living)" },
  { year: "2021", label: "Moves home", color: "var(--cat-education)" },
  { year: "2023", label: "Attendance drops", color: "var(--cat-health)" },
  { year: "2024", label: "Support in place", color: "var(--cat-family)" },
];

const STEPS = [
  ["Tell us the basics", "Initials or a reference, the young person's date of birth, and who is preparing the chronology."],
  ["Answer questions area by area", "Living arrangements, education, health and wellbeing, family, professionals, significant events. Say no to any area that doesn't apply."],
  ["Review it", "See everything you have entered in one list, and change anything before you finish."],
  ["View the timeline", "Category lanes or a story path, with the option to focus on one life stage or a range of years."],
  ["Download what you need", "The PDF report, the detailed HTML file or a printed copy — plus a CSV to keep."],
];

const CHECKS = [
  "Have the key dates to hand — moves, school changes, placements and significant events. Month and year is enough for everything.",
  "Use initials or a reference rather than full names, in the details as well as in event labels and notes.",
  "Export a CSV before you close the tab. Nothing is saved automatically, and closing the page clears the screen.",
  "Not sure how it works? Load the sample timeline first — it is fictional, and takes a second to clear again.",
];

/** Landing screen shown when the app opens: what it does, how it works, and the privacy promise. */
export function Introduction({ hasData, onStart, onSample, onSkip, onOpen, onDismissNotice }: Props) {
  const [fading, setFading] = useState(false);
  const [showDetails, setShowDetails] = useState(false);

  /** Fade this screen out before handing over to the next one. */
  const fadeTo = (run: () => void) => {
    if (fading) return;
    setFading(true);
    window.setTimeout(() => { run(); setFading(false); }, 150);
  };

  return (
    <section
      aria-labelledby="intro-title"
      className={`no-print fixed inset-0 z-40 flex h-dvh flex-col overflow-hidden bg-background ${fading ? "fade-out" : ""}`}
    >
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-3xl items-start gap-3 px-4 py-3">
          <p role="note" className="flex items-start gap-2 text-xs text-muted-foreground">
            <Lock size={14} className="mt-0.5 shrink-0" />
            <span>Nothing you enter leaves this device or is saved. Closing this tab clears everything. Use Export CSV to keep a copy.</span>
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={`mx-auto max-w-3xl space-y-5 px-4 py-6 sm:py-8 ${fading ? "" : "fade-in"}`}>
          {onDismissNotice && <SmallScreenNotice onDismiss={onDismissNotice} />}
          <div className="panel grid items-center gap-6 sm:grid-cols-[1.15fr_1fr] sm:gap-8 sm:!p-8">
            <div className="space-y-3">
              <h2 id="intro-title" className="font-display text-3xl font-extrabold leading-tight sm:text-4xl sm:leading-tight">
                Build a young person's chronology
              </h2>
              <p className="text-sm text-muted-foreground sm:text-base">
                Turn a written history into a clear timeline. Nothing is uploaded, and nothing is kept when you close the tab.
              </p>
            </div>

            <figure>
              <figcaption className="mb-2 text-xs font-medium text-muted-foreground">Example timeline</figcaption>
              <ol className="relative space-y-2.5 before:absolute before:bottom-5 before:left-[6px] before:top-5 before:w-0.5 before:bg-border before:content-['']">
                {EXAMPLE.map((e) => (
                  <li key={e.year} className="relative flex items-center gap-3">
                    <span aria-hidden="true" className="h-3.5 w-3.5 shrink-0 rounded-full ring-4 ring-card" style={{ background: e.color }} />
                    <span
                      className="min-w-0 rounded-lg border px-3 py-2 text-sm"
                      style={{
                        background: `color-mix(in oklab, ${e.color} 9%, hsl(var(--card)))`,
                        borderColor: `color-mix(in oklab, ${e.color} 30%, hsl(var(--card)))`,
                      }}
                    >
                      <span className="mr-2 font-bold tabular-nums">{e.year}</span>{e.label}
                    </span>
                  </li>
                ))}
              </ol>
            </figure>
          </div>

          <div className="space-y-3">
            <ul aria-label="What you can download" className="panel grid divide-y !p-0 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              {OUTPUTS.map((o) => (
                <li key={o.name} className="flex items-center gap-3 px-4 py-3 sm:py-4">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-notice text-notice-foreground">{o.icon}</span>
                  <span className="min-w-0">
                    <span className="block font-display text-sm font-bold leading-snug">{o.name}</span>
                    <span className="block text-xs text-muted-foreground">{o.desc}</span>
                  </span>
                </li>
              ))}
            </ul>
            <p role="note" className="flex items-start gap-1.5 px-1 text-xs text-muted-foreground">
              <FlaskConical size={14} className="mt-px shrink-0 text-warning" />
              <span>
                <strong className="text-foreground">Free while we test it.</strong> It will move to the premium{" "}
                <a className="underline hover:text-foreground" href={PREMIUM_URL} target="_blank" rel="noreferrer noopener">SEMH Toolkit</a>{" "}
                and leave this site, so keep a CSV of your work.
              </span>
            </p>
          </div>

          <div className="panel">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 text-left"
              aria-expanded={showDetails}
              onClick={() => setShowDetails((s) => !s)}
            >
              <h3 className="font-display text-lg font-bold">How it works &amp; what to know</h3>
              <ChevronDown size={18} className={`shrink-0 text-muted-foreground transition-transform ${showDetails ? "rotate-180" : ""}`} />
            </button>

            {showDetails && (
              <div className="mt-4 space-y-5">
                <ol className="space-y-3">
                  {STEPS.map(([title, desc], i) => (
                    <li key={title} className="flex gap-3">
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent text-xs font-bold text-accent-foreground">{i + 1}</span>
                      <span className="min-w-0">
                        <span className="block font-semibold">{title}</span>
                        <span className="block text-sm text-muted-foreground">{desc}</span>
                      </span>
                    </li>
                  ))}
                </ol>

                <ul className="space-y-2.5 border-t pt-4">
                  {CHECKS.map((c) => (
                    <li key={c} className="flex gap-2.5 text-sm">
                      <Check size={16} className="mt-0.5 shrink-0 text-accent" />
                      <span className="min-w-0 text-muted-foreground">{c}</span>
                    </li>
                  ))}
                </ul>

                <p className="flex items-start gap-2 border-t pt-4 text-xs text-muted-foreground">
                  <Lock size={14} className="mt-0.5 shrink-0" />
                  <span>
                    No account, no upload: the page makes no network requests at all, so everything stays on this
                    device until you export it. Treat the finished timeline as confidential — it contains
                    sensitive personal information.
                  </span>
                </p>
              </div>
            )}
          </div>

          {/* A picture of the "Try a sample" chronology. To refresh it: load the sample, screenshot the timeline, crop off the key, save as webp. */}
          <figure className="panel space-y-3">
            <figcaption>
              <span className="block font-display text-lg font-bold">What a finished chronology looks like</span>
              <span className="block text-sm text-muted-foreground">This is the sample, and everything in it is fictional. Select the picture to see it full size.</span>
            </figcaption>
            <a href="/chronology-sample.webp" target="_blank" rel="noopener" className="block overflow-hidden rounded-lg border">
              <img
                src="/chronology-sample.webp"
                width={4776}
                height={1960}
                loading="lazy"
                alt="Sample chronology from 2012 to 2028, with coloured lanes for living arrangements, education, health, family, professional involvement and significant events, and a wellbeing line underneath. Opens full size in a new tab."
                className="block h-auto w-full"
              />
            </a>
          </figure>

          <p className="text-center text-xs text-muted-foreground">
            Already have a chronology saved as a CSV? Use "Open a saved chronology" below<span className="hidden md:inline">, or drag the file anywhere onto this page</span>.
          </p>
        </div>
      </div>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-3xl flex-wrap items-center gap-2 px-4 py-3 max-sm:[&>.btn]:min-h-11 max-sm:[&>.btn]:flex-auto">
          <button type="button" className="btn btn-primary" onClick={() => fadeTo(onStart)}>
            Start step by step <ArrowRight size={15} />
          </button>
          <button type="button" className="btn" onClick={() => fadeTo(onSample)}>
            <Sparkles size={15} /> Try a sample
          </button>
          <button type="button" className="btn" onClick={onOpen}>
            <FolderOpen size={15} /> Open a saved chronology{!hasData && " (CSV)"}
          </button>
          {hasData && (
            <button type="button" className="btn ml-auto" onClick={() => fadeTo(onSkip)}>
              Skip to timeline <ArrowRight size={15} />
            </button>
          )}
        </div>
      </footer>
    </section>
  );
}
