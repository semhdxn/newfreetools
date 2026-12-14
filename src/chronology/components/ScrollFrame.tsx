import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Horizontal scroller with no scrollbar. Round buttons at the left and right edges scroll the
 * content in that direction, and only appear when there is more to see that way.
 * Touch, trackpad and arrow keys still work.
 */
export function ScrollFrame({ children, label }: { children: ReactNode; label: string }) {
  const scroller = useRef<HTMLDivElement>(null);
  const [can, setCan] = useState({ left: false, right: false });

  const update = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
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

  const go = (dir: -1 | 1) => scroller.current?.scrollBy({ left: dir * Math.max(200, scroller.current.clientWidth * 0.8), behavior: "smooth" });

  const arrow = "no-print absolute top-1/2 z-30 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full border bg-card text-foreground shadow-card transition-opacity hover:bg-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";

  return (
    <div className="relative mt-3 rounded-xl border shadow-card">
      <div ref={scroller} onScroll={update} tabIndex={0} role="region" aria-label={label} className="no-scrollbar overflow-x-auto rounded-xl">
        {children}
      </div>
      <button type="button" aria-label="Scroll timeline left" tabIndex={can.left ? 0 : -1} onClick={() => go(-1)}
        className={`${arrow} left-2 ${can.left ? "opacity-95" : "pointer-events-none opacity-0"}`}>
        <ChevronLeft size={22} />
      </button>
      <button type="button" aria-label="Scroll timeline right" tabIndex={can.right ? 0 : -1} onClick={() => go(1)}
        className={`${arrow} right-2 ${can.right ? "opacity-95" : "pointer-events-none opacity-0"}`}>
        <ChevronRight size={22} />
      </button>
    </div>
  );
}
