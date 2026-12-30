import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import type { jsPDF } from "jspdf";
import type { toPng as ToPng } from "html-to-image";
import { TimelineSummary } from "@/chronology/components/TimelineSummary";
import type { Person, TimelineEvent } from "@/chronology/lib/timeline";

const WIDTH = 1060; // px: the panel's full width, so a phone doesn't produce a narrow, squashed page

export interface SummaryImage { src: string; w: number; h: number }

/** Photographs a hidden, full-width copy of the summary panel for the last page of the PDFs. */
export async function summaryImage(toPng: typeof ToPng, person: Person, events: TimelineEvent[]): Promise<SummaryImage> {
  const host = document.createElement("div");
  host.className = "no-print";
  host.style.cssText = `position:fixed;left:-30000px;top:0;width:${WIDTH}px;pointer-events:none`;
  (document.querySelector(".chron") ?? document.body).appendChild(host);
  const root = createRoot(host);
  try {
    flushSync(() => root.render(<TimelineSummary person={person} events={events} />));
    const node = host.firstElementChild as HTMLElement;
    const w = node.scrollWidth, h = node.scrollHeight;
    const src = await toPng(node, { pixelRatio: 2, backgroundColor: getComputedStyle(node).backgroundColor, width: w, height: h });
    return { src, w, h };
  } finally {
    root.unmount();
    host.remove();
  }
}

/** Draws the summary as large as the space allows, centred across the page. */
export function drawSummary(pdf: jsPDF, img: SummaryImage, x: number, y: number, availW: number, availH: number) {
  const scale = Math.min(availW / img.w, availH / img.h);
  const w = img.w * scale;
  pdf.addImage(img.src, "PNG", x + (availW - w) / 2, y, w, img.h * scale, undefined, "FAST");
}
