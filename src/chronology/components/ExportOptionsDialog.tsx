export interface ExportOpts { notes: boolean; ids: boolean; towns: boolean }

const FIELDS = [
  ["notes", "Event notes", "Event notes and reasons for wellbeing judgements"],
  ["ids", "Identifying details", "Reference, date of birth and prepared by"],
  ["towns", "Towns and cities", "Where each placement was. Distances between homes are removed too"],
] as const;

interface Props {
  title: string;
  confirmLabel: string;
  opts: ExportOpts;
  onChange: (o: ExportOpts) => void;
  onCancel: () => void;
  onConfirm: () => void;
  busy: boolean;
}

/** Asks what to include before a file that may be shared leaves the tool. */
export function ExportOptionsDialog({ title, confirmLabel, opts, onChange, onCancel, onConfirm, busy }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-md rounded-xl bg-card p-5 shadow-card">
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">Choose what to include in the file before saving it.</p>
        <div className="mt-4 space-y-3">
          {FIELDS.map(([k, label, hint]) => (
            <label key={k} className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3">
              <input type="checkbox" className="mt-1 h-4 w-4" checked={opts[k]} onChange={(e) => onChange({ ...opts, [k]: e.target.checked })} />
              <span><span className="block text-sm font-medium">{label}</span><span className="block text-xs text-muted-foreground">{hint}</span></span>
            </label>
          ))}
        </div>
        {!opts.ids && <p className="mt-3 text-xs text-muted-foreground">Without the date of birth, the age bands won't appear on the timeline.</p>}
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn" onClick={onCancel}>Cancel</button>
          <button type="button" className="btn btn-primary" disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
