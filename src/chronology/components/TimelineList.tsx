import { forwardRef, useState } from "react";
import { ChevronDown, Pencil } from "lucide-react";
import { Badge } from "@/chronology/components/TimelineSheet";
import { categoryIcon } from "@/chronology/lib/icons";
import { homeMoves } from "@/chronology/lib/insights";
import { CATEGORIES, ageInYear, catById, dateText, displayLabel, formatDate, type Person, type TimelineEvent } from "@/chronology/lib/timeline";
import { wellbeingOf } from "@/chronology/lib/wellbeing";

interface Props {
  person: Person;
  /** Every event, used for the category buttons, the total and the distance moved. */
  all: TimelineEvent[];
  /** The events to list: already filtered and in date order. */
  shown: TimelineEvent[];
  /** The hidden categories, shared with the Filters panel. */
  hidden: Set<string>;
  onHidden: (hidden: Set<string>) => void;
  /** Turns off every filter and the focus, for when they leave nothing to show. */
  onShowAll: () => void;
  onEdit: (e: TimelineEvent) => void;
}

/** Short names, so the buttons fit on two or three rows of a phone. */
const SHORT: Record<string, string> = { living: "Home", education: "Education", health: "Health", family: "Family", services: "Professional", significant: "Significant" };
const CHIP = "inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors md:min-h-9";

/** The chronology from top to bottom, for phones: grouped by year, one card per event, details on tap. */
export const TimelineList = forwardRef<HTMLDivElement, Props>(function TimelineList({ person, all, shown, hidden, onHidden, onShowAll, onEdit }, ref) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const toggle = (id: string) => setOpen((o) => { const n = new Set(o); n.has(id) ? n.delete(id) : n.add(id); return n; });

  const cats = CATEGORIES.filter((c) => all.some((e) => e.category === c.id));
  const isOnly = (id: string) => !hidden.has(id) && cats.every((c) => c.id === id || hidden.has(c.id));
  // Hides everything else, exactly as if it had been done in Filters. A second tap brings it all back.
  const only = (id: string) => onHidden(new Set(hidden.size && isOnly(id) ? [] : CATEGORIES.filter((c) => c.id !== id).map((c) => c.id)));

  const moves = new Map(homeMoves(all).map((m) => [m.to.id, m]));
  const years: { year: number; events: TimelineEvent[] }[] = [];
  shown.forEach((e) => {
    const year = Number(e.start.slice(0, 4)), last = years[years.length - 1];
    if (last?.year === year) last.events.push(e); else years.push({ year, events: [e] });
  });

  return (
    <div ref={ref} className="no-print mx-auto mt-3 max-w-2xl scroll-mt-4">
      <div role="group" aria-label="Show one category" className="flex flex-wrap gap-1.5">
        <button type="button" aria-pressed={!hidden.size} onClick={() => onHidden(new Set())}
          className={`${CHIP} ${hidden.size ? "bg-card" : "border-foreground bg-foreground font-semibold text-background"}`}>All</button>
        {cats.map((c) => {
          const Icon = categoryIcon(c.id);
          const on = hidden.size > 0 && !hidden.has(c.id);
          return (
            <button key={c.id} type="button" aria-pressed={on} aria-label={c.name} title={c.name} onClick={() => only(c.id)}
              className={`${CHIP} ${on ? "font-semibold text-card" : "bg-card"}`}
              style={{ borderColor: `var(--cat-${c.id})`, backgroundColor: on ? `var(--cat-${c.id})` : undefined }}>
              <Icon size={14} className="shrink-0" style={on ? undefined : { color: `var(--cat-${c.id})` }} />{SHORT[c.id] ?? c.name}
            </button>
          );
        })}
      </div>

      <p className="mt-3 text-xs text-muted-foreground" aria-live="polite">
        {person.dob && `Born ${formatDate(person.dob, person.dobPrecision)} · `}
        {shown.length === all.length ? `${all.length} event${all.length === 1 ? "" : "s"}` : `Showing ${shown.length} of ${all.length} events. Downloads include only these.`}
      </p>

      {!shown.length && all.length > 0 && (
        <div className="panel mt-3 space-y-3 text-center text-sm text-muted-foreground">
          <p>No events match your filters.</p>
          <button type="button" className="btn" onClick={onShowAll}>Show all events</button>
        </div>
      )}

      {years.map(({ year, events }) => {
        const age = ageInYear(person.dob, year);
        return (
          <section key={year} aria-labelledby={`list-year-${year}`}>
            <h2 id={`list-year-${year}`} className="mb-2 mt-5 flex items-baseline gap-2 text-lg font-bold">
              {year}{age !== null && <span className="text-xs font-normal text-muted-foreground">age {age}</span>}
            </h2>
            {/* The line runs down the middle of a 2.5rem column that the icons are centred in. */}
            <ul className="relative space-y-2 before:absolute before:inset-y-0 before:left-5 before:w-0.5 before:-translate-x-1/2 before:bg-border">
              {events.map((e) => {
                const isOpen = open.has(e.id);
                const wb = wellbeingOf(e);
                const move = moves.get(e.id);
                return (
                  <li key={e.id} className="relative flex items-start gap-2">
                    <span className="flex h-14 w-10 shrink-0 items-center justify-center" aria-hidden><Badge e={e} /></span>
                    <div className="min-w-0 flex-1 rounded-xl border border-l-4 bg-card shadow-card" style={{ borderLeftColor: `var(--cat-${e.category})` }}>
                      <button type="button" aria-expanded={isOpen} aria-controls={`list-event-${e.id}`} onClick={() => toggle(e.id)}
                        className="flex min-h-14 w-full items-center gap-2 rounded-xl px-3 py-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary">
                        <span className="min-w-0 flex-1">
                          <span className="block break-words text-sm font-semibold leading-snug">
                            {displayLabel(e)}
                            {e.critical && <span className="ml-1.5 inline-block rounded-full bg-destructive px-1.5 py-0.5 align-middle text-[10px] font-bold leading-none text-destructive-foreground">Critical</span>}
                          </span>
                          <span className="mt-0.5 block text-xs text-muted-foreground">{dateText(e)} · {catById(e.category).name}</span>
                        </span>
                        <ChevronDown size={16} className={`shrink-0 text-muted-foreground transition-transform ${isOpen ? "rotate-180" : ""}`} />
                      </button>
                      {isOpen && (
                        <div id={`list-event-${e.id}`} className="mx-3 border-t pb-3 pt-2.5 text-sm">
                          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1.5 [&_dd]:break-words [&_dt]:text-muted-foreground">
                            <dt>Type</dt><dd>{e.type}</dd>
                            <dt>{e.end || e.ongoing ? "Dates" : "Date"}</dt><dd>{dateText(e)}</dd>
                            {e.location && (<><dt>Place</dt><dd>{e.location}</dd></>)}
                            {move && move.miles !== null && move.miles > 0 && (<><dt>Moved</dt><dd>{move.miles} miles from {move.from.location} (straight line)</dd></>)}
                            <dt>Importance</dt><dd className="capitalize">{e.significance}</dd>
                            <dt>Wellbeing</dt>
                            <dd>
                              <b className="wellbeing-symbol" data-tone={wb.tone} aria-hidden>{wb.symbol}</b> {wb.label}
                              <span className="text-xs text-muted-foreground"> · practitioner judgement</span>
                              {e.wellbeingNote && <span className="mt-0.5 block whitespace-pre-wrap">{e.wellbeingNote}</span>}
                            </dd>
                            {e.note && (<><dt>Notes</dt><dd className="whitespace-pre-wrap">{e.note}</dd></>)}
                          </dl>
                          <button type="button" className="btn mt-3 h-10 w-full sm:w-auto" aria-label={`Edit ${e.label}`} onClick={() => onEdit(e)}><Pencil size={15} /> Edit</button>
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
});
