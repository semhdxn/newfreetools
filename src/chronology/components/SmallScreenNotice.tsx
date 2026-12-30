import { Monitor, X } from "lucide-react";

/** One dismissible line for phones: the tool works there, but a timeline is wide. Never shown from 768px up. */
export function SmallScreenNotice({ onDismiss, className = "" }: { onDismiss: () => void; className?: string }) {
  return (
    <div role="note" className={`no-print flex items-start gap-2 rounded-xl border bg-card py-1 pl-3 pr-1 text-xs text-muted-foreground md:hidden ${className}`}>
      <Monitor size={15} className="mt-2.5 shrink-0 text-primary" />
      <p className="min-w-0 flex-1 py-2">
        <strong className="text-foreground">Best viewed on a larger screen.</strong> You can do everything on a phone, but the timeline is wide, so swipe sideways to see it all.
      </p>
      <button type="button" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg hover:bg-secondary" aria-label="Dismiss this message" onClick={onDismiss}><X size={16} /></button>
    </div>
  );
}
