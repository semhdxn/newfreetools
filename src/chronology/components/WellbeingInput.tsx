import { ChipSelect, type ChipOption } from "@/chronology/components/ChipSelect";
import { WELLBEING_OPTIONS, type WellbeingImpact } from "@/chronology/lib/wellbeing";

interface Props {
  impact?: WellbeingImpact | undefined;
  note?: string | undefined;
  onChange: (impact: WellbeingImpact | undefined, note: string) => void;
}

const IMPACT_OPTIONS: ChipOption<WellbeingImpact | "">[] = [
  { value: "", label: "Unassessed" },
  ...WELLBEING_OPTIONS.map((o) => ({ value: o.value, label: `${o.symbol} ${o.label}` })),
];

export function WellbeingInput({ impact, note = "", onChange }: Props) {
  return (
    <fieldset className="min-w-0 space-y-2">
      <legend className="text-sm font-semibold">In your judgement, how did this affect their wellbeing? (optional)</legend>
      <ChipSelect label="Practitioner judgement" options={IMPACT_OPTIONS} value={impact ?? ""} onChange={(v) => onChange(v || undefined, note)} />
      <label className="label">
        Reason for your judgement (optional)
        <textarea aria-label="Reason for your judgement (optional)" className="field mt-1 min-h-16" value={note} autoComplete="off" onChange={(e) => onChange(impact, e.target.value)} />
      </label>
      <p className="text-xs text-muted-foreground">Practitioner judgement—not a wellbeing assessment.</p>
    </fieldset>
  );
}
