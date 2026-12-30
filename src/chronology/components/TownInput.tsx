import { useEffect, useId, useRef, useState } from "react";
import { MIN_TOWN_LETTERS, matchTowns } from "@/chronology/lib/locations";

/**
 * "Town or city" field. Free text, with matching towns listed directly under the box once a few letters are typed.
 * Replaces a native datalist, whose length and position the browser controls.
 */
export function TownInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const list = useRef<HTMLUListElement>(null);
  const matches = open ? matchTowns(value) : [];
  const showing = matches.length > 0;

  // Keep the list in view when the field sits near the bottom of the screen.
  useEffect(() => { if (showing) list.current?.scrollIntoView?.({ block: "nearest" }); }, [showing, matches.length]);

  const close = () => { setOpen(false); setActive(-1); };
  const pick = (town: string) => { onChange(town); close(); };

  return (
    <div className="relative">
      <label className="label" htmlFor={id}>Town or city</label>
      <input
        id={id}
        className="field"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showing}
        aria-controls={showing ? `${id}-list` : undefined}
        aria-activedescendant={showing && active >= 0 ? `${id}-${active}` : undefined}
        value={value}
        placeholder="e.g. Leeds"
        title={`Type ${MIN_TOWN_LETTERS} letters to see suggestions`}
        autoComplete="off"
        onChange={(e) => { onChange(e.target.value); setOpen(true); setActive(-1); }}
        onBlur={close}
        onKeyDown={(e) => {
          if (!showing) return;
          if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % matches.length); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i <= 0 ? matches.length : i) - 1); }
          else if (e.key === "Enter" && active >= 0) { e.preventDefault(); pick(matches[active]!); }
          else if (e.key === "Escape") { e.stopPropagation(); close(); }
        }}
      />
      {showing && (
        <ul ref={list} id={`${id}-list`} role="listbox" aria-label="Matching towns and cities" className="absolute left-0 top-full z-20 mt-1 w-full scroll-mb-4 rounded-lg border bg-card p-1 shadow-soft">
          {matches.map((town, i) => (
            <li
              key={town}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              className={`cursor-pointer rounded-md px-2 py-2 text-sm hover:bg-secondary ${i === active ? "bg-secondary" : ""}`}
              onMouseDown={(e) => e.preventDefault()} // keep focus in the box so blur doesn't close the list before the click
              onClick={() => pick(town)}
            >
              {town}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
