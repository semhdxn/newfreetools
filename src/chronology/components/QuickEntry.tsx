import { useState } from "react";
import { Plus, SlidersHorizontal } from "lucide-react";
import { CATEGORIES, catById, newId, wantsLocation, type Significance, type TimelineEvent } from "@/chronology/lib/timeline";
import { MonthYearInput } from "@/chronology/components/MonthYearInput";
import { SCHOOL_START_HINT, STARTED_SCHOOL } from "@/chronology/lib/schoolStart";
import { ChipSelect, EVENT_OR_PERIOD, SIGNIFICANCE_OPTIONS } from "@/chronology/components/ChipSelect";
import { UK_LOCATIONS } from "@/chronology/lib/locations";
import { AdditionalInfo } from "@/chronology/components/AdditionalInfo";
import { WellbeingInput } from "@/chronology/components/WellbeingInput";
import type { WellbeingImpact } from "@/chronology/lib/wellbeing";

interface Props {
  onAdd: (e: TimelineEvent) => void;
  onMore: () => void;
  hideHeading?: boolean;
  /** Suggested date for a "Started school" event, or "" when there is none. */
  schoolStart?: string;
}

const CATEGORY_OPTIONS = CATEGORIES.map((c) => ({ value: c.id, label: c.name, accent: `var(--cat-${c.id})` }));

/** Quick-add form shown inside the focused "Add an event" screen. */
export function QuickEntry({ onAdd, onMore, hideHeading, schoolStart = "" }: Props) {
  const [enteredDate, setDate] = useState("");
  const [approximate, setApproximate] = useState(false);
  const [critical, setCritical] = useState(false);
  const [category, setCategory] = useState("living");
  const [type, setType] = useState<string>(catById("living").types[0]);
  const [label, setLabel] = useState("");
  const [significance, setSignificance] = useState<Significance>("medium");
  const [error, setError] = useState("");
  const [hasEnd, setHasEnd] = useState(true);
  const [end, setEnd] = useState("");
  const [location, setLocation] = useState("");
  const [note, setNote] = useState("");
  const [wellbeingImpact, setWellbeingImpact] = useState<WellbeingImpact>();
  const [wellbeingNote, setWellbeingNote] = useState("");
  const suggested = type === STARTED_SCHOOL && !enteredDate ? schoolStart : "";
  const date = enteredDate || suggested;
  const types = catById(category).types as readonly string[];
  const periodCat = category === "living" || category === "education";
  const locField = wantsLocation(type);
  const isPeriod = periodCat && hasEnd;
  const needsLabel = category === "significant" && type.trim().toLowerCase() === "other";

  const commit = () => {
    if (!date) { setError("Choose a month and year"); return; }
    if (needsLabel && !label.trim()) { setError('Please describe the event in the label ("Other" needs a description)'); return; }
    const useEnd = isPeriod && end;
    if (useEnd && end < date) { setError("The 'to' date is before the 'from' date"); return; }
    setError("");
    onAdd({
      id: newId(), category, type, label: label.trim() || type, location: locField ? location.trim() : "",
      start: date, startPrecision: "month", end: useEnd ? end : "", endPrecision: "month",
      ongoing: false, approximate, significance, note: note.trim(), critical,
      wellbeingImpact, wellbeingNote: wellbeingNote.trim(),
    });
    setLabel(""); setEnd(""); setLocation(""); setNote(""); setApproximate(false); setCritical(false);
    setWellbeingImpact(undefined); setWellbeingNote("");
  };

  return (
    <section className="panel space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          {!hideHeading && <h2 className="text-base font-bold">Add an event</h2>}
          <p className="text-xs text-muted-foreground">Press Enter in the label to add.</p>
        </div>
        <button type="button" className="btn" onClick={onMore}><SlidersHorizontal size={14} /> More details</button>
      </div>
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); commit(); }}>
        <ChipSelect
          label="Category"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={(id) => { const c = catById(id); setCategory(c.id); setType(c.types[0]); setHasEnd(c.id === "living" || c.id === "education"); setEnd(""); }}
        />
        <ChipSelect label="Type" options={types.map((t) => ({ value: t, label: t }))} value={type} onChange={setType} />
        {category === "significant" && <p className="-mt-1 text-xs text-muted-foreground">Choose "Other" for any adverse childhood experience or circumstance not listed here, and describe it in the label.</p>}
        {periodCat && (
          <ChipSelect
            label="Is this a single event or a period?"
            options={EVENT_OR_PERIOD}
            value={hasEnd ? "period" : "event"}
            onChange={(v) => { setHasEnd(v === "period"); if (v === "event") setEnd(""); }}
          />
        )}
        <div className={`grid gap-3 ${isPeriod ? "sm:grid-cols-2" : ""}`}>
          <MonthYearInput label={isPeriod ? "From" : "Date"} value={date} onChange={setDate} />
          {isPeriod && <MonthYearInput label="To" value={end} onChange={setEnd} min={date} startAt={date} clearable />}
        </div>
        {suggested && <p className="-mt-1 text-xs text-muted-foreground">{SCHOOL_START_HINT}</p>}
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
          <div>
            <span className="label">Label{needsLabel && " (required)"}</span>
            <input className="field" aria-required={needsLabel} value={label} placeholder="Short description (avoid full names)" autoComplete="off" onChange={(e) => setLabel(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary h-10"><Plus size={16} /> Add</button>
        </div>
        {locField && (
          <div className="max-w-xs">
            <span className="label">Town or city</span>
            <input className="field" list="uk-towns-q" value={location} placeholder="e.g. Leeds" autoComplete="off" onChange={(e) => setLocation(e.target.value)} />
          </div>
        )}
        <ChipSelect label="Significance" options={SIGNIFICANCE_OPTIONS} value={significance} onChange={setSignificance} />
        <label className="inline-flex items-start gap-2 text-sm"><input type="checkbox" className="mt-0.5 h-4 w-4" checked={critical} onChange={(e) => setCritical(e.target.checked)} /><span><span className="font-medium">Critical event</span><span className="block text-xs text-muted-foreground">Tick if this was a critical event in the young person's story. You can filter to these on the timeline.</span></span></label>
        <AdditionalInfo hasValue={!!note || approximate || !!wellbeingImpact || !!wellbeingNote}>
          <label className="inline-flex items-center gap-2 text-sm"><input type="checkbox" checked={approximate} onChange={(e) => setApproximate(e.target.checked)} /> Date approximate</label>
          <div>
            <span className="label">Note</span>
            <textarea className="field min-h-20" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Anything else worth recording (avoid full names)" />
          </div>
          <WellbeingInput impact={wellbeingImpact} note={wellbeingNote} onChange={(impact, note) => { setWellbeingImpact(impact); setWellbeingNote(note); }} />
        </AdditionalInfo>
      </form>
      <datalist id="uk-towns-q">{UK_LOCATIONS.map((t) => <option key={t} value={t} />)}</datalist>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </section>
  );
}
