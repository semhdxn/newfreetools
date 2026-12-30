import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/** Run an export with the dates bar in its normal place (the live page offsets it while scrolling). */
export async function withStaticAxis<T>(fn: () => Promise<T>): Promise<T> {
  document.documentElement.classList.add("chron-static");
  await new Promise((r) => requestAnimationFrame(() => r(null)));
  try { return await fn(); } finally { document.documentElement.classList.remove("chron-static"); }
}

/**
 * Horizontal scroller with no scrollbar. Round buttons in the page margins, either side of the frame,
 * scroll the content in that direction, and only appear when there is more to see that way.
 * They stay halfway down the screen as the page scrolls, within the height of the timeline.
 * Windows too narrow to have margins (under 1366px) get them by insetting the frame a little. Phones
 * can't spare the width, so there the buttons are smaller and straddle the frame's edge.
 * Touch, trackpad and arrow keys still work.
 */
export function ScrollFrame({ children, label }: { children: ReactNode; label: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [can, setCan] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    el.style.setProperty("--frame-w", `${el.clientWidth}px`); // sizes the parts of the sheet that don't scroll
    setCan({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [update]);

  // The dates bar follows the page as you scroll down, until the bottom of the timeline is reached.
  // (position: sticky can't do this, because the horizontal scroller traps it.)
  const frame = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const place = () => {
      raf = 0;
      const f = frame.current, sc = scroller.current;
      if (!f || !sc) return;
      const axes = sc.querySelectorAll<HTMLElement>(".chron-axis");
      // The bar stops at the bottom of the timeline itself, above the key.
      const key = sc.querySelector<HTMLElement>("[data-icon-key]");
      const limit = (key ?? sc).getBoundingClientRect()[key ? "top" : "bottom"];
      axes.forEach((a) => {
        const cur = Number(a.dataset.off || 0);
        const natural = a.getBoundingClientRect().top - cur;
        const off = Math.max(0, Math.min(-natural, limit - natural - a.offsetHeight - 6));
        a.dataset.off = String(off);
        a.style.transform = off > 0 ? `translateY(${off}px)` : "";
        a.style.zIndex = off > 0 ? "25" : "";
        a.style.boxShadow = off > 0 ? "0 2px 4px -2px rgba(0,0,0,.25)" : "";
      });
    };
    const onScroll = place;
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    place();
    return () => { window.removeEventListener("scroll", onScroll); window.removeEventListener("resize", onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // A short step (about three years of a standard timeline) so one press moves a little, not a whole screen.
  const go = (dir: -1 | 1) => {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * Math.min(360, Math.max(160, el.clientWidth * 0.25)), behavior: "smooth" });
  };

  // A full-height strip on each side for the button to stick within. Only the button takes clicks.
  const rail = "no-print pointer-events-none absolute inset-y-3 z-30";
  const arrow = "sticky top-[calc(50vh-1.375rem)] grid h-9 w-9 md:h-11 md:w-11 place-items-center rounded-full border bg-card text-foreground shadow-card transition-opacity hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";

  return (
    <div ref={frame} className="relative mt-3 md:max-[1365px]:mx-10 rounded-xl border shadow-card">
      <div ref={scroller} onScroll={update} tabIndex={0} role="region" aria-label={label} className="no-scrollbar overflow-x-auto rounded-xl">
        {children}
      </div>
      <div className={`${rail} -left-3 md:-left-12`}>
        <button type="button" aria-label="Scroll timeline left" tabIndex={can.left ? 0 : -1} onClick={() => go(-1)}
          className={`${arrow} ${can.left ? "pointer-events-auto opacity-95" : "opacity-0"}`}>
          <ChevronLeft size={22} />
        </button>
      </div>
      <div className={`${rail} -right-3 md:-right-12`}>
        <button type="button" aria-label="Scroll timeline right" tabIndex={can.right ? 0 : -1} onClick={() => go(1)}
          className={`${arrow} ${can.right ? "pointer-events-auto opacity-95" : "opacity-0"}`}>
          <ChevronRight size={22} />
        </button>
      </div>
    </div>
  );
}
