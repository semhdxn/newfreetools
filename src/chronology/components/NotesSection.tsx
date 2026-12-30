import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface Props {
  value: string;
  onChange: (v: string) => void;
}

/** Collapsed-by-default "Notes" drop-down. Starts open only when the event already has a note. */
export function NotesSection({ value, onChange }: Props) {
  const [open, setOpen] = useState(!!value);
  return (
    <div className="min-w-0 rounded-lg border">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span>Notes <span className="font-normal text-muted-foreground">(optional)</span></span>
        <ChevronDown size={16} className={`shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && (
        <div className="border-t px-3 py-3">
          <textarea aria-label="Notes" className="field min-h-20" value={value} onChange={(e) => onChange(e.target.value)} placeholder="Anything else worth recording (avoid full names)" />
        </div>
      )}
    </div>
  );
}
