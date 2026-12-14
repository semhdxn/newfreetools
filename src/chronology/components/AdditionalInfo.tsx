import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";

interface Props {
  /** Open on first render only when there is already something in the section (e.g. editing an existing event). */
  hasValue?: boolean;
  children: ReactNode;
}

/** Collapsed-by-default drop-down for the optional extras on an event. */
export function AdditionalInfo({ hasValue = false, children }: Props) {
  const [open, setOpen] = useState(hasValue);
  return (
    <div className="min-w-0 rounded-lg border">
      <button
        type="button"
        className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm font-medium"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
      >
        <span>
          Additional information <span className="font-normal text-muted-foreground">(optional: note, approximate date, wellbeing)</span>
        </span>
        <ChevronDown size={16} className={`shrink-0 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && <div className="space-y-3 border-t px-3 py-3">{children}</div>}
    </div>
  );
}
