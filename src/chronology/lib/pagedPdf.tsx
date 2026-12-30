import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { TimelineSheet, type TimelineView } from "@/chronology/components/TimelineSheet";
import type { ExportOpts } from "@/chronology/components/ExportOptionsDialog";
import { loadHtmlToImage, loadJsPdf } from "@/chronology/lib/exportModules";
import { catById, displayLabel, formatDate, todayISO, yearFrac, type Person, type TimelineEvent } from "@/chronology/lib/timeline";
import { drawSummary, summaryImage } from "@/chronology/lib/summaryPage";
import { wellbeingOf } from "@/chronology/lib/wellbeing";

interface Args {
  person: Person;
  /** Events to include, already filtered to what is shown on screen and sorted by date. */
  events: TimelineEvent[];
  hidden: Set<string>;
  view: TimelineView;
  paper: "a4" | "a3";
  opts: ExportOpts;
  fileName: string;
}

type Line = { t: string; s: "b" | "n" | "m" | "i" | "c" };
type Placed = { e: TimelineEvent; lines: Line[]; h: number; col: number; y: number };
type Plan = { a: number; b: number; bw: number; bh: number; scale: number; stripMM: number; fs: number; pages: Placed[][]; items: TimelineEvent[]; firstH: number };

const PT = 0.3528; // millimetres per point
const MAX_YEARS = 8;
const MIN_SCALE = 0.19; // mm per pixel: below this the timeline text gets too small to read on paper
const PRESETS = [
  { fs: 7.5, note: Infinity },
  { fs: 6.8, note: Infinity },
  { fs: 6.5, note: 400 },
  { fs: 6.5, note: 160 },
  { fs: 6.5, note: 0 },
];

const dateText = (e: TimelineEvent) =>
  `${e.approximate ? "c. " : ""}${formatDate(e.start, e.startPrecision)}${e.ongoing ? " – ongoing" : e.end ? ` – ${formatDate(e.end, e.endPrecision)}` : ""}`;

const clip = (t: string, max: number) => (max === Infinity || t.length <= max ? t : max <= 0 ? "" : `${t.slice(0, max).trimEnd()}…`);

/**
 * Portrait report: a few years of timeline at the top of each page, with the detail of the events that
 * start in those years underneath. Each page's span is sized to its content, so a page never spills
 * onto a near-empty extra page. The last page is the summary of the same events.
 */
export async function exportPagedPdf({ person, events, hidden, view, paper, opts, fileName }: Args) {
  const [{ jsPDF }, { toPng }] = await Promise.all([loadJsPdf(), loadHtmlToImage()]);

  const p: Person = opts.ids ? person : { ...person, label: "Reference removed", dob: "", preparedBy: "" };
  const evs = events.map((e) => ({ ...e, note: opts.notes ? e.note : "", wellbeingNote: opts.notes ? e.wellbeingNote : "", location: opts.towns ? e.location : "" }));
  if (!evs.length) throw new Error("There are no events to report");
  const numbering = new Map(evs.map((e, i) => [e.id, i + 1]));
  const today = todayISO();
  const endF = (e: TimelineEvent) => yearFrac(e.ongoing ? today : e.end || e.start);
  const starts = evs.map((e) => yearFrac(e.start));
  if (p.dob) starts.push(yearFrac(p.dob));
  const Y0 = Math.floor(Math.min(...starts));
  const Y1 = Math.max(Math.ceil(Math.max(...evs.map(endF)) + 0.01), Y0 + 1);

  // Hidden copy of the timeline sheet that we measure and photograph one window at a time.
  const host = document.createElement("div");
  host.className = "no-print";
  host.style.cssText = "position:fixed;left:-30000px;top:0;pointer-events:none";
  (document.querySelector(".chron") ?? document.body).appendChild(host);
  const root = createRoot(host);
  const render = (a: number, b: number) => {
    flushSync(() => root.render(<TimelineSheet person={p} events={evs} hidden={hidden} view={view} focus={[a, b]} simple numbering={numbering} />));
    const sheet = host.firstElementChild as HTMLElement;
    return { sheet, body: sheet.querySelector<HTMLElement>("[data-tl-body]")! };
  };

  try {
    const pdf = new jsPDF({ orientation: "portrait", unit: "mm", format: paper });
    const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
    const m = 8, availW = pw - m * 2, headH = 15, top = m + headH, bottom = ph - 11, fullH = bottom - top;
    const gap = 6, colW = (availW - gap) / 2;
    const scaleCap = paper === "a3" ? 0.42 : 0.3;

    const font = (s: Line["s"], fs: number) => { pdf.setFont("helvetica", s === "b" || s === "c" ? "bold" : s === "i" ? "italic" : "normal"); pdf.setFontSize(fs); };
    const linesFor = (e: TimelineEvent, fs: number, noteMax: number): Line[] => {
      const out: Line[] = [];
      const add = (text: string, s: Line["s"]) => { font(s, fs); for (const t of pdf.splitTextToSize(text, colW) as string[]) out.push({ t, s }); };
      add(`${numbering.get(e.id)}. ${displayLabel(e)}`, "b");
      add(`${dateText(e)} · ${catById(e.category).name} · ${e.type}${e.significance === "high" ? " · High significance" : ""}`, "m");
      if (e.critical) add("CRITICAL EVENT", "c");
      if (e.wellbeingImpact) add(`Wellbeing: ${wellbeingOf(e).label} (practitioner judgement)${e.wellbeingNote ? `: ${clip(e.wellbeingNote, noteMax)}` : ""}`, "n");
      if (e.note && noteMax > 0) add(clip(e.note, noteMax), "i");
      return out;
    };

    /** Lay the events out in two columns; whatever does not fit the first page runs onto later full pages. */
    const flow = (items: TimelineEvent[], fs: number, noteMax: number, firstH: number): Placed[][] => {
      const lh = fs * PT * 1.3, gapY = 1.8;
      const pages: Placed[][] = [[]];
      let col = 0, y = 0, cap = firstH;
      for (const e of items) {
        const lines = linesFor(e, fs, noteMax);
        const h = lines.length * lh;
        if (y > 0 && y + h > cap) {
          col++; y = 0;
          if (col > 1) { pages.push([]); col = 0; cap = fullH; }
        }
        pages[pages.length - 1]!.push({ e, lines, h, col, y });
        y += h + gapY;
      }
      return pages;
    };
    const lhOf = (fs: number) => fs * PT * 1.3;

    const plan = (a: number, b: number, shrink: boolean): Plan => {
      const { body } = render(a, b);
      const bw = body.scrollWidth, bh = body.scrollHeight;
      const scale = Math.min(availW / bw, scaleCap, (fullH * 0.55) / bh);
      const stripMM = bh * scale;
      const items = evs.filter((e) => { const y = yearFrac(e.start); return y >= a && y < b; });
      const firstH = fullH - stripMM - 4;
      let chosen: Placed[][] = [];
      let fs = PRESETS[0]!.fs;
      for (const pr of shrink ? PRESETS : PRESETS.slice(0, 1)) {
        chosen = flow(items, pr.fs, pr.note, firstH); fs = pr.fs;
        if (chosen.length === 1) break;
      }
      return { a, b, bw, bh, scale, stripMM, fs, pages: chosen, items, firstH };
    };

    // Grow each window year by year while the strip and its details still fit on one page.
    const plans: Plan[] = [];
    for (let a = Y0; a < Y1;) {
      let best = plan(a, a + 1, true);
      for (let n = 2; n <= MAX_YEARS && a + n <= Y1 && best.pages.length === 1 && best.fs === PRESETS[0]!.fs; n++) {
        const next = plan(a, a + n, false);
        if (next.pages.length > 1 || availW / next.bw < MIN_SCALE) break;
        best = next;
      }
      // Spare room on the page: make the detail text larger rather than leave it blank.
      if (best.pages.length === 1 && best.fs === PRESETS[0]!.fs) {
        for (const fs of [10, 9, 8.5, 8]) {
          const bigger = flow(best.items, fs, Infinity, best.firstH);
          if (bigger.length === 1) { best = { ...best, fs, pages: bigger }; break; }
        }
      }
      plans.push(best);
      a = best.b;
    }
    const total = plans.reduce((n, pl) => n + pl.pages.length, 0) + 1; // + the summary page

    const header = (page: number, subtitle: string, hint = "") => {
      pdf.setTextColor(0);
      pdf.setFont("helvetica", "bold"); pdf.setFontSize(11);
      pdf.text(`Chronology: ${p.label || "-"}`, m, m + 4);
      pdf.setFont("helvetica", "normal"); pdf.setFontSize(7.5);
      pdf.text(`${p.dob ? `DOB: ${formatDate(p.dob, p.dobPrecision)} · ` : ""}Prepared by: ${p.preparedBy || "-"} · Date prepared: ${formatDate(today, "day")}`, m, m + 8);
      pdf.text(subtitle, m, m + 11.5);
      pdf.text(`Page ${page} of ${total}`, pw - m, m + 4, { align: "right" });
      pdf.setTextColor(110); pdf.setFontSize(6.5);
      if (hint) pdf.text(hint, pw - m, m + 11.5, { align: "right" });
      pdf.setFontSize(6.5);
      pdf.text("Confidential. Contains sensitive personal information. Handle in line with your organisation's data protection policy.", m, ph - 5);
      pdf.setTextColor(0);
    };

    const drawItems = (placed: Placed[], fs: number, y0: number) => {
      const lh = lhOf(fs);
      for (const it of placed) {
        const x = m + it.col * (colW + gap);
        it.lines.forEach((ln, i) => {
          font(ln.s, fs);
          if (ln.s === "c") pdf.setTextColor(185, 28, 28); else pdf.setTextColor(ln.s === "m" ? 100 : 0);
          pdf.text(ln.t, x, y0 + it.y + i * lh + fs * PT * 0.9);
        });
      }
      pdf.setTextColor(0);
    };

    let page = 0;
    for (const pl of plans) {
      for (let i = 0; i < pl.pages.length; i++) {
        if (page > 0) pdf.addPage();
        page++;
        header(page, `Years ${pl.a} to ${pl.b}${i > 0 ? " (continued)" : ""}`,
          i > 0 ? "" : view === "story" ? "Events starting in these years are listed below." : "Numbers on the timeline match the event list below.");
        if (i === 0) {
          const { sheet, body } = render(pl.a, pl.b);
          const png = await toPng(body, { pixelRatio: 2, backgroundColor: getComputedStyle(sheet).backgroundColor, width: body.scrollWidth, height: body.scrollHeight });
          pdf.addImage(png, "PNG", m, top, pl.bw * pl.scale, pl.bh * pl.scale, undefined, "FAST");
          const detailTop = top + pl.stripMM + 4;
          if (!pl.pages[0]!.length) { pdf.setFontSize(8); pdf.setTextColor(110); pdf.text("No events start in these years. Events shown above began earlier.", m, detailTop + 4); pdf.setTextColor(0); }
          drawItems(pl.pages[0]!, pl.fs, detailTop);
        } else {
          drawItems(pl.pages[i]!, pl.fs, top);
        }
      }
    }
    const summary = await summaryImage(toPng, p, evs);
    pdf.addPage();
    header(total, "Summary of the events in this report");
    drawSummary(pdf, summary, m, top, availW, fullH);
    pdf.save(fileName);
  } finally {
    root.unmount();
    host.remove();
  }
}
