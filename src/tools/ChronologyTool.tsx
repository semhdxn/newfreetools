import { Link } from "react-router-dom";
import { createPortal } from "react-dom";
import "@/chronology/chron.css";
import { SmallScreenNotice } from "@/chronology/components/SmallScreenNotice";
import { TestingNotice } from "@/chronology/components/TestingNotice";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, ChevronDown, ChevronUp, Download, FileText, Globe, ListChecks, Lock, Pencil, Plus, Printer, RotateCcw, SlidersHorizontal, Sparkles, Trash2, Upload, X } from "lucide-react";
import { AGE_BANDS, TimelineSheet, type TimelineView } from "@/chronology/components/TimelineSheet";
import { TimelineList } from "@/chronology/components/TimelineList";
import { ExportOptionsDialog, type ExportOpts } from "@/chronology/components/ExportOptionsDialog";
import { ScrollFrame, withStaticAxis } from "@/chronology/components/ScrollFrame";
import { TimelineSummary } from "@/chronology/components/TimelineSummary";
import { drawSummary, summaryImage } from "@/chronology/lib/summaryPage";
import { EventForm } from "@/chronology/components/EventForm";
import { QuickEntry } from "@/chronology/components/QuickEntry";
import { GuidedEntry } from "@/chronology/components/GuidedEntry";
import { Introduction } from "@/chronology/components/Introduction";
import { ExportLoadError, loadHtmlToImage, loadJsPdf, loadPagedPdf, warmExportModules } from "@/chronology/lib/exportModules";
import { suggestSchoolStart } from "@/chronology/lib/schoolStart";
import { sampleTimeline } from "@/chronology/lib/sample";
import { reportCounts, wellbeingOf } from "@/chronology/lib/wellbeing";
import { ImportPreview } from "@/chronology/components/ImportPreview";
import { MonthYearInput } from "@/chronology/components/MonthYearInput";
import { Menu, MenuItem } from "@/chronology/components/Menu";
import {
  CATEGORIES, catById, dateText, displayLabel, downloadBlob, emptyPerson, eventKey, formatDate, newId, parseCSV, safeRef, shownEvents, templateCSV, toCSV, todayISO,
  type ImportResult, type Person, type TimelineEvent,
} from "@/chronology/lib/timeline";

/**
 * Pixel ratio for rendering an element to an image. Browsers refuse canvases past a size limit
 * (Safari and mobile browsers are the strictest, roughly 16 million pixels in total), and a timeline
 * spanning decades is very wide, so use up to 2x for sharpness but scale down when it would not fit.
 */
const safeRatio = (node: HTMLElement) => {
  const w = Math.max(1, node.scrollWidth), h = Math.max(1, node.scrollHeight);
  return Math.max(0.25, Math.min(2, 16000 / Math.max(w, h), Math.sqrt(14_000_000 / (w * h))));
};

type HtmlOpts = ExportOpts;

/** Phones held either way up. Only read once, as the page opens, so turning the phone or picking another view is never overridden. */
const isPhone = () => window.matchMedia("(max-width: 767px), (pointer: coarse) and (max-height: 500px)").matches;

export default function ChronologyTool() {
  const [person, setPerson] = useState<Person>(emptyPerson);
  const [events, setEvents] = useState<TimelineEvent[]>([]);
  const [dirty, setDirty] = useState(false);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [redact, setRedact] = useState<{ person: Person; clean: (e: TimelineEvent) => TimelineEvent } | null>(null);
  const [htmlOpts, setHtmlOpts] = useState<HtmlOpts | null>(null);
  const [pdfOpts, setPdfOpts] = useState<ExportOpts | null>(null);
  const [editing, setEditing] = useState<TimelineEvent | "new" | null>(null);
  const [pending, setPending] = useState<{ name: string; result: ImportResult } | null>(null);
  const [toast, setToast] = useState("");
  const [dragging, setDragging] = useState(false);
  const [paper, setPaper] = useState<"a4" | "a3">("a4");
  const [busy, setBusy] = useState(false);
  const [screenView, setScreenView] = useState<TimelineView | "list">(() => (isPhone() ? "list" : "lanes"));
  const listView = screenView === "list";
  // Downloads and printing always use a timeline layout, so the list falls back to the standard one.
  const view: TimelineView = listView ? "lanes" : screenView;
  const [criticalOnly, setCriticalOnly] = useState(false);
  const [hideLow, setHideLow] = useState(false);
  const [simple, setSimple] = useState(false);
  const [focus, setFocus] = useState("all");
  const [fromY, setFromY] = useState("");
  const [toY, setToY] = useState("");
  const [mode, setMode] = useState<"intro" | "timeline" | "guided">("intro");
  const [smallNotice, setSmallNotice] = useState(true); // dismissed for this visit only: nothing is stored
  const [showAdd, setShowAdd] = useState(false);
  const [showPerson, setShowPerson] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [showEvents, setShowEvents] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [showYears, setShowYears] = useState(false);
  const [draftFrom, setDraftFrom] = useState("");
  const [draftTo, setDraftTo] = useState("");
  const [undoEvs, setUndoEvs] = useState<TimelineEvent[]>([]);
  const [step, setStep] = useState(0);
  const [sticky, setSticky] = useState<{ category: string; type: string; significance: TimelineEvent["significance"] }>({ category: "", type: "", significance: "medium" });
  const [formSeq, setFormSeq] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);
  const barRef = useRef<HTMLDivElement>(null);
  const [headerSlot, setHeaderSlot] = useState<HTMLElement | null>(null);
  useEffect(() => { setHeaderSlot(document.getElementById("header-slot")); }, []);
  // Wait for the page itself to finish loading before fetching the export files.
  useEffect(() => { const t = setTimeout(() => void warmExportModules(), 1500); return () => clearTimeout(t); }, []);
  const [barH, setBarH] = useState(80);
  const sheetRef = useRef<HTMLDivElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const hasData = events.length > 0 || !!person.label || !!person.dob || !!person.preparedBy;
  // Details stay tucked away once they're filled in; the form is only forced open on a blank sheet.
  const personOpen = showPerson || !hasData;
  const dobYear = person.dob ? Number(person.dob.slice(0, 4)) + (Number(person.dob.slice(5, 7)) - 1) / 12 : null;
  const yearSpan = useMemo<[number, number]>(() => {
    const ys = events.flatMap((e) => [e.start, e.end].filter(Boolean).map((d) => Number(d.slice(0, 4))));
    if (dobYear !== null) ys.push(Math.floor(dobYear));
    const now = new Date().getFullYear();
    return ys.length ? [Math.min(...ys), Math.max(...ys, Math.min(now, Math.max(...ys) + 1))] : [now - 5, now];
  }, [events, dobYear]);
  const yearOptions = Array.from({ length: yearSpan[1] - yearSpan[0] + 2 }, (_, i) => yearSpan[0] + i);
  const focusRange = useMemo<[number, number] | null>(() => {
    if (focus.startsWith("stage:") && dobYear !== null) {
      const b = AGE_BANDS[Number(focus.slice(6))];
      return b ? [dobYear + b.from, dobYear + b.to] : null;
    }
    if (focus === "range" && fromY && toY) {
      const a = Number(fromY), z = Number(toY);
      return [Math.min(a, z), Math.max(a, z) + 1];
    }
    return null;
  }, [focus, fromY, toY, dobYear]);

  useEffect(() => {
    if (!dirty || !hasData) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, [dirty, hasData]);

  // The bottom toolbar can wrap onto several rows on a narrow screen, so the page makes room for its real height.
  useEffect(() => {
    const el = barRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setBarH(Math.ceil(el.getBoundingClientRect().height)));
    ro.observe(el);
    setBarH(Math.ceil(el.getBoundingClientRect().height));
    return () => ro.disconnect();
  }, [mode, hasData]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), undoEvs.length ? 8000 : toast.length > 120 ? 20000 : 5000);
    return () => clearTimeout(t);
  }, [toast, undoEvs]);
  useEffect(() => { if (!toast) setUndoEvs([]); }, [toast]);
  useEffect(() => {
    if (!showAdd) return;
    const h = (e: KeyboardEvent) => { if (e.key === "Escape") setShowAdd(false); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [showAdd]);

  const sorted = useMemo(() => [...events].sort((a, b) => a.start.localeCompare(b.start)), [events]);
  const byShow = (e: TimelineEvent) => !criticalOnly || !!e.critical;
  // What is on screen, used by the PDF and HTML downloads too so they match it.
  const shown = useMemo(() => shownEvents(events, { hidden, hideLow, criticalOnly, focus: focusRange }), [events, hidden, hideLow, criticalOnly, focusRange]);
  const activeFilters = hidden.size + (focus !== "all" ? 1 : 0) + (hideLow ? 1 : 0) + (criticalOnly ? 1 : 0);
  const updatePerson = (p: Partial<Person>) => { setPerson((o) => ({ ...o, ...p })); setDirty(true); };
  const fileBase = () => `timeline_${safeRef(person.label)}_${todayISO()}`;

  const saveEvent = (ev: TimelineEvent) => { setEvents((o) => (o.some((x) => x.id === ev.id) ? o.map((x) => (x.id === ev.id ? ev : x)) : [...o, ev])); setDirty(true); };
  const stickyDraft = (): TimelineEvent => {
    const cat = sticky.category ? catById(sticky.category) : CATEGORIES[0];
    const type = (cat.types as readonly string[]).includes(sticky.type) ? sticky.type : cat.types[0];
    return { id: newId(), category: cat.id, type, label: "", location: "", start: "", startPrecision: "month", end: "", endPrecision: "month", ongoing: false, approximate: false, significance: sticky.significance, note: "" };
  };
  const addQuick = (ev: TimelineEvent) => { saveEvent(ev); setToast(`Added "${ev.label}".`); };

  const readFile = (file: File | undefined) => {
    if (fileRef.current) fileRef.current.value = "";
    if (!file) return;
    if (!/\.csv$/i.test(file.name) && file.type !== "text/csv") { setToast("Please choose a .csv file."); return; }
    const reader = new FileReader();
    reader.onload = () => setPending({ name: file.name, result: parseCSV(String(reader.result ?? "")) });
    reader.onerror = () => setToast("Could not read that file.");
    reader.readAsText(file);
  };

  const confirmImport = (how: "replace" | "merge") => {
    if (!pending) return;
    const { person: p, events: incoming } = pending.result;
    if (how === "replace" || !hasData) {
      setPerson(p ?? emptyPerson());
      setEvents(incoming);
      setToast(`Loaded ${incoming.length} event(s).`);
      setDirty(false);
    } else {
      const keys = new Set(events.map(eventKey));
      const fresh = incoming.filter((e) => { const k = eventKey(e); if (keys.has(k)) return false; keys.add(k); return true; });
      setEvents((o) => [...o, ...fresh]);
      if (p) setPerson((o) => ({ label: o.label || p.label, dob: o.dob || p.dob, dobPrecision: o.dob ? o.dobPrecision : p.dobPrecision, preparedBy: o.preparedBy || p.preparedBy }));
      setToast(`Added ${fresh.length} event(s); skipped ${incoming.length - fresh.length} exact duplicate(s).`);
      setDirty(true);
    }
    setPending(null);
    if (mode === "intro") setMode("timeline");
  };

  const exportCSV = () => { downloadBlob(toCSV(person, sorted), `${fileBase()}.csv`); setDirty(false); setToast("CSV downloaded. Store it securely: it contains sensitive information."); };
  const openFile = () => fileRef.current?.click();

  const renderPng = async (ratio?: number) => {
    const { toPng } = await loadHtmlToImage();
    const node = sheetRef.current!;
    const bg = getComputedStyle(node).backgroundColor;
    return withStaticAxis(() => toPng(node, { pixelRatio: ratio ?? safeRatio(node), backgroundColor: bg, width: node.scrollWidth, height: node.scrollHeight }));
  };

  const exportSimplePDF = async () => {
    setBusy(true); setSimple(true);
    try {
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 80))));
      const { jsPDF } = await loadJsPdf();
      const sheet = sheetRef.current;
      const body = sheet?.querySelector<HTMLElement>("[data-tl-body]");
      if (!sheet || !body) throw new Error("Report not ready");
      const R = safeRatio(sheet);
      const img = new Image();
      await new Promise<void>(async (resolve, reject) => { img.onload = () => resolve(); img.onerror = reject; try { img.src = await renderPng(R); } catch (err) { reject(err); } });
      const [sr, br] = await withStaticAxis(async () => [sheet.getBoundingClientRect(), body.getBoundingClientRect()] as const);
      const bg = getComputedStyle(sheet).backgroundColor;
      const crop = (el: HTMLElement) => {
        const r = el.getBoundingClientRect();
        const c = document.createElement("canvas");
        c.width = Math.min(el.scrollWidth, 1400) * R; c.height = el.scrollHeight * R;
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("Cannot create report image");
        ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, (r.left - sr.left) * R, (r.top - sr.top) * R, c.width, c.height, 0, 0, c.width, c.height);
        return c;
      };
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: paper });
      const pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight(), m = 6, availW = pw - m * 2;
      const footer = () => { pdf.setFontSize(7); pdf.text("Confidential. Contains sensitive personal information. Handle in line with your organisation's data protection policy.", m, ph - 2); };
      const headH = 15.5;
      const availH = ph - m * 2 - headH;
      const bw = body.scrollWidth * R, bh = body.scrollHeight * R;
      // Maximise the whole timeline onto this one page rather than splitting it across several.
      const scale = Math.min(availW / bw, availH / bh);
      if (scale <= 0) throw new Error("Report too large");
      const visible = shown;
      const n = reportCounts(visible);
      pdf.setFontSize(12);
      pdf.text(`Chronology overview: ${person.label || "-"}`, m, m + 4.5);
      pdf.setFontSize(8);
      pdf.text(`${person.dob ? `DOB: ${formatDate(person.dob, person.dobPrecision)} · ` : ""}Prepared by: ${person.preparedBy || "-"} · Date prepared: ${formatDate(todayISO(), "day")}`, m, m + 8.5);
      pdf.text(`${n.homeMoves} home moves | ${n.educationChanges} education changes | ${n.significantEvents} high-significance events | ${n.unassessed} wellbeing impacts unassessed`, m, m + 12.5);
      {
        const c = document.createElement("canvas");
        c.width = bw; c.height = bh;
        const ctx = c.getContext("2d");
        if (!ctx) throw new Error("Cannot create report image");
        ctx.fillStyle = bg; ctx.fillRect(0, 0, c.width, c.height);
        const bx = (br.left - sr.left) * R, by = (br.top - sr.top) * R;
        ctx.drawImage(img, bx, by, bw, bh, 0, 0, bw, bh);
        pdf.addImage(c.toDataURL("image/jpeg", 0.88), "JPEG", m, m + headH, bw * scale, bh * scale, undefined, "FAST");
        footer();
      }

      const labels = sheet.querySelector<HTMLElement>("[data-report-labels]");
      const key = sheet.querySelector<HTMLElement>("[data-icon-key]");
      // The key is pinned on screen, so measure it where the image has it.
      const panels = await withStaticAxis(async () => [labels, key].filter((el): el is HTMLElement => !!el).map(crop));
      if (panels.length) {
        pdf.addPage();
        const panelScale = availW / (1400 * R);
        pdf.setFontSize(12); pdf.text(`Event list: ${person.label || "-"}`, m, m + 4.5);
        pdf.setFontSize(8);
        pdf.text(`${visible.length} event${visible.length === 1 ? "" : "s"} shown · Date prepared: ${formatDate(todayISO(), "day")}`, m, m + 8.5);
        let y2 = m + headH;
        for (const c of panels) {
          pdf.addImage(c.toDataURL("image/jpeg", 0.9), "JPEG", m, y2, c.width * panelScale, c.height * panelScale, undefined, "FAST");
          y2 += c.height * panelScale + 2;
        }
      }
      footer();
      if (visible.length) {
        const { toPng } = await loadHtmlToImage();
        const summary = await summaryImage(toPng, person, visible);
        pdf.addPage();
        drawSummary(pdf, summary, m, m, availW, ph - m * 2);
        footer();
      }
      pdf.save(`${fileBase()}_overview.pdf`);
    } catch (err) { console.error("PDF export failed:", err); setToast(err instanceof ExportLoadError ? err.message : `Could not create PDF (${err instanceof Error ? err.message : "unknown error"}). Try focusing on a shorter period for a very large chronology.`); }
    finally { setSimple(false); setBusy(false); }
  };

  const exportPagedPDF = async (opts: ExportOpts) => {
    setBusy(true);
    try {
      const { exportPagedPdf } = await loadPagedPdf();
      await exportPagedPdf({ person, events: shown, hidden, view, paper, opts, fileName: `${fileBase()}_report.pdf` });
    } catch (err) {
      console.error("Paged PDF export failed:", err);
      setToast(err instanceof ExportLoadError ? err.message : `Could not create the PDF report (${err instanceof Error ? err.message : "unknown error"}).`);
    } finally { setBusy(false); }
  };

  const exportHTML = async (opts: HtmlOpts) => {
    setBusy(true);
    const realPerson = person, realShown = shown;
    try {
      const person = opts.ids ? realPerson : { ...realPerson, label: "Reference removed", dob: "", preparedBy: "" };
      const clean = (e: TimelineEvent) => ({ ...e, note: opts.notes ? e.note : "", wellbeingNote: opts.notes ? e.wellbeingNote : "", location: opts.towns ? e.location : "" });
      setRedact({ person, clean });
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      await new Promise((r) => setTimeout(r, 150));
      const { toJpeg } = await loadHtmlToImage();
      const snap = (n: HTMLElement) => withStaticAxis(() => toJpeg(n, { quality: 0.85, pixelRatio: safeRatio(n), backgroundColor: getComputedStyle(n).backgroundColor, width: n.scrollWidth, height: n.scrollHeight }));
      const tlRatio = safeRatio(sheetRef.current!);
      const tl = await snap(sheetRef.current!);
      const sm = summaryRef.current ? await snap(summaryRef.current) : "";
      const sheetEl = sheetRef.current!;
      // Measured in the export layout, so the hover areas line up with the image.
      const tips = await withStaticAxis(async () => {
      const sr = sheetEl.getBoundingClientRect(), W = sheetEl.scrollWidth, H = sheetEl.scrollHeight;
      return [...sheetEl.querySelectorAll<HTMLElement>("[title]")].map((el) => {
        const r = el.getBoundingClientRect();
        return { t: el.getAttribute("title") || "", l: (r.left - sr.left) / W * 100, tp: (r.top - sr.top) / H * 100, w: r.width / W * 100, h: r.height / H * 100 };
      }).filter((t) => t.t && t.w > 0).sort((a, b) => b.w * b.h - a.w * a.h);
      });
      setRedact(null);
      const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
      const visible = realShown.map(clean);
      const rows = visible.map((e) => {
        const when = formatDate(e.start, e.startPrecision) + (e.end ? ` – ${formatDate(e.end, e.endPrecision)}` : e.ongoing ? " – ongoing" : "");
        return `<tr data-cat="${esc(e.category)}" data-sig="${e.significance}" data-crit="${e.critical ? 1 : 0}"><td>${e.approximate ? "c. " : ""}${esc(when)}</td><td>${esc(catById(e.category)?.name ?? e.category)}</td><td>${esc(e.type)}</td><td>${esc(displayLabel(e))}</td><td class="sig-${e.significance}">${e.significance}${e.critical ? " · <strong>critical</strong>" : ""}</td><td>${esc(wellbeingOf(e).label)}<br><small>Practitioner judgement</small>${e.wellbeingNote ? `<br>${esc(e.wellbeingNote).replace(/\n/g, "<br>")}` : ""}</td><td>${esc(e.note).replace(/\n/g, "<br>")}</td></tr>`;
      }).join("");
      const cats = CATEGORIES.filter((c) => !hidden.has(c.id)).map((c) => `<label><input type="checkbox" checked value="${c.id}"> ${esc(c.name)}</label>`).join("");
      const title = `Chronology: ${person.label || "-"}`;
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'unsafe-inline'"><title>${esc(title)}</title>
<style>body{font-family:system-ui,sans-serif;margin:0;background:#faf8f6;color:#222}header,main{padding:16px 24px}header{background:#fff;border-bottom:1px solid #e5e0dc}h1{margin:0 0 4px;font-size:20px}.meta{color:#666;font-size:13px}.conf{background:#fdecee;color:#8a1c2b;padding:8px 24px;font-size:13px}.card{background:#fff;border:1px solid #e5e0dc;border-radius:12px;padding:12px;margin-bottom:16px}.scroll{overflow:auto;max-height:80vh}.scroll img{display:block;transform-origin:0 0}.tools{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin-bottom:10px;font-size:14px}input[type=search],select{padding:6px 8px;border:1px solid #ccc;border-radius:8px;font:inherit}button{padding:4px 10px;border:1px solid #ccc;border-radius:8px;background:#fff;cursor:pointer}table{width:100%;border-collapse:collapse;font-size:14px}th,td{text-align:left;padding:6px 8px;border-bottom:1px solid #eee;vertical-align:top}th{background:#f3efec;position:sticky;top:0}.sig-high{color:#b0122b;font-weight:600}.sig-low{color:#888}img.sum{max-width:100%}.tlw{position:relative;display:inline-block}.tip{position:absolute;cursor:help;border-radius:6px}.tip:hover,.tip:focus{outline:2px solid #b0122b;outline-offset:1px;z-index:5}.tip:hover::after,.tip:focus::after{content:attr(data-t);position:absolute;left:50%;top:100%;margin-top:6px;transform:translateX(-50%);background:#222;color:#fff;padding:6px 9px;border-radius:8px;font-size:12px;line-height:1.35;white-space:pre-line;width:max-content;max-width:280px;z-index:10;pointer-events:none;box-shadow:0 4px 12px rgba(0,0,0,.25)}@media print{.tools,.zoom{display:none}.scroll{max-height:none;overflow:visible}}</style></head><body>
<header><h1>${esc(title)}</h1><div class="meta">${person.dob ? `DOB: ${esc(formatDate(person.dob, person.dobPrecision))} · ` : ""}Prepared by: ${esc(person.preparedBy || "-")} · Date prepared: ${esc(formatDate(todayISO(), "day"))}</div></header>
<div class="conf">Confidential. Contains sensitive personal information. Handle in line with your organisation's data protection policy.</div>
<main><section class="card"><div class="tools zoom"><strong>Timeline</strong><button data-z="-">−</button><button data-z="0">Fit</button><button data-z="+">+</button></div><p class="meta" style="margin:0 0 8px">Hover over or tap any icon or event to see what it means.</p><div class="scroll"><div class="tlw"><img id="tl" src="${tl}" data-r="${tlRatio.toFixed(3)}" alt="Timeline">${tips.map((t) => `<span class="tip" tabindex="0" title="${esc(t.t)}" data-t="${esc(t.t)}" style="left:${t.l.toFixed(3)}%;top:${t.tp.toFixed(3)}%;width:${t.w.toFixed(3)}%;height:${t.h.toFixed(3)}%"></span>`).join("")}</div></div></section>
${sm ? `<section class="card"><strong>Summary</strong><img class="sum" src="${sm}" alt="Summary"></section>` : ""}
<section class="card"><div class="tools"><strong>Events (<span id="n">${visible.length}</span>)</strong><input type="search" id="q" placeholder="Search events and notes"><select id="sig"><option value="">All events</option><option value="critical">Critical events only</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select>${cats}</div>
<div class="scroll"><table><thead><tr><th>Date</th><th>Area</th><th>Type</th><th>Event</th><th>Significance</th><th>Wellbeing impact</th><th>Note</th></tr></thead><tbody>${rows}</tbody></table></div></section></main>
<script>(function(){var img=document.getElementById('tl'),z=1,r=+img.getAttribute('data-r')||2;function fit(){var w=img.parentNode.clientWidth;z=Math.min(1,w/img.naturalWidth*r);ap()}function ap(){img.style.width=(img.naturalWidth/r*z)+'px'}img.onload=fit;if(img.complete)fit();document.querySelectorAll('[data-z]').forEach(function(b){b.onclick=function(){var d=b.dataset.z;if(d==='0')fit();else{z=Math.max(.2,Math.min(4,z*(d==='+'?1.25:.8)));ap()}}});
var q=document.getElementById('q'),s=document.getElementById('sig'),boxes=[].slice.call(document.querySelectorAll('.tools input[type=checkbox]'));function f(){var t=q.value.toLowerCase(),on=boxes.filter(function(b){return b.checked}).map(function(b){return b.value}),n=0;document.querySelectorAll('tbody tr').forEach(function(r){var ok=on.indexOf(r.dataset.cat)>-1&&(!s.value||(s.value==='critical'?r.dataset.crit==='1':r.dataset.sig===s.value))&&r.textContent.toLowerCase().indexOf(t)>-1;r.style.display=ok?'':'none';if(ok)n++});document.getElementById('n').textContent=n}q.oninput=f;s.onchange=f;boxes.forEach(function(b){b.onchange=f})})();</script></body></html>`;
      downloadBlob(html, `${fileBase()}.html`, "text/html;charset=utf-8");
    } catch (err) { setToast(err instanceof ExportLoadError ? err.message : "Could not create HTML file."); } finally { setRedact(null); setBusy(false); }
  };

  const print = () => {
    const node = sheetRef.current!;
    document.documentElement.classList.add("chron-static"); // measure the sheet as it prints
    const pageWidthPx = (paper === "a4" ? 297 - 16 : 420 - 16) * 3.78;
    document.documentElement.style.setProperty("--print-scale", String(Math.min(1, pageWidthPx / node.scrollWidth)));
    document.documentElement.classList.remove("chron-static");
    const style = document.createElement("style");
    style.textContent = `@page { size: ${paper.toUpperCase()} landscape; margin: 8mm; }`;
    document.head.appendChild(style);
    window.print();
    setTimeout(() => style.remove(), 500);
  };

  const clearAll = () => {
    if (!confirm("Clear everything? Anything not exported will be lost.")) return;
    setPerson(emptyPerson()); setEvents([]); setDirty(false);
  };

  const [entryKey, setEntryKey] = useState(0);
  const startOver = () => {
    if ((events.length > 0 || person.label || person.dob || person.preparedBy) && !confirm("Start again? This clears the young person's details and every event. Anything not exported will be lost.")) return;
    setPerson(emptyPerson()); setEvents([]); setHidden(new Set()); setDirty(false);
    setEditing(null); setShowAdd(false); setShowSummary(false); setShowEvents(false); setShowPerson(false);
    setStep(0); setEntryKey((k) => k + 1); setMode("guided"); window.scrollTo(0, 0);
  };

  const loadSample = () => {
    if (events.length > 0 && !confirm("Load the sample timeline? Everything currently on screen will be replaced — export it first if you want to keep it.")) return;
    const s = sampleTimeline();
    setPerson(s.person); setEvents(s.events); setHidden(new Set()); setDirty(false);
    setToast("Sample timeline loaded — everything shown is fictional.");
  };

  const toggleCat = (id: string) => setHidden((h) => { const n = new Set(h); n.has(id) ? n.delete(id) : n.add(id); return n; });
  const deleteEvent = (ev: TimelineEvent) => {
    setEvents((o) => o.filter((x) => x.id !== ev.id)); setDirty(true);
    setUndoEvs((u) => [...u, ev]); setToast(`Deleted "${displayLabel(ev)}".`);
  };
  const undoDelete = () => {
    const ev = undoEvs[undoEvs.length - 1];
    if (!ev) return;
    setEvents((o) => [...o, ev]); setDirty(true);
    setUndoEvs((u) => u.slice(0, -1)); setToast(`Restored "${displayLabel(ev)}".`);
  };

  return (
    <div
      className={`chron ${mode === "timeline" ? "min-h-screen" : ""}`}
      style={mode === "timeline" ? ({ "--bar-h": `${barH}px`, paddingBottom: barH + 16 } as React.CSSProperties) : undefined}
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={(e) => { if (e.currentTarget === e.target) setDragging(false); }}
      onDrop={(e) => { e.preventDefault(); setDragging(false); readFile(e.dataTransfer.files[0]); }}
    >
      <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" aria-label="Open a saved chronology CSV" onChange={(e) => readFile(e.target.files?.[0])} />
      {mode === "timeline" && (<>
      {mode === "timeline" && headerSlot && createPortal(
        <div className="no-print flex min-w-0 flex-1 items-center justify-end gap-3">
          <div className="min-w-0 text-right">
            <h1 className="flex min-w-0 flex-wrap items-center justify-end gap-x-2 gap-y-0.5 text-base font-extrabold leading-tight sm:text-xl">
              <span className={person.label ? "max-sm:sr-only" : ""}>Chronology Builder</span>
              {person.label && <span className="max-w-full truncate rounded-full bg-accent px-2.5 py-0.5 text-sm font-bold text-accent-foreground">{person.label}</span>}
            </h1>
            <p className="flex min-w-0 flex-wrap items-center justify-end gap-x-3 gap-y-0.5 text-xs text-muted-foreground">
              {person.dob && <span className="hidden sm:inline">Born {formatDate(person.dob, person.dobPrecision)}</span>}
              {person.preparedBy && <span className="hidden sm:inline">Prepared by {person.preparedBy}</span>}
              <button type="button" className="inline-flex items-center gap-1 font-medium text-primary underline max-sm:py-1.5" aria-expanded={personOpen} onClick={() => setShowPerson(true)}>
                <Pencil size={11} /> {person.label || person.dob || person.preparedBy ? <span>Change<span className="max-sm:sr-only"> details</span></span> : "Add details"}
              </button>
            </p>
          </div>
          <span className="shrink-0 whitespace-nowrap">
          <Menu label="Menu" align="right" className="inline-flex min-h-9 items-center gap-1 max-sm:min-h-11 max-sm:rounded-lg max-sm:border max-sm:px-3 max-sm:text-sm max-sm:font-medium">
            {(close) => (<>
              <MenuItem icon={<BookOpen size={15} />} onClick={() => { close(); setMode("intro"); }}>Introduction</MenuItem>
              <MenuItem icon={<ListChecks size={15} />} onClick={() => { close(); setMode("guided"); }}>Back to questions</MenuItem>
              <MenuItem icon={<RotateCcw size={15} />} hint="Clears data and resets" onClick={() => { close(); startOver(); }}>Start again</MenuItem>
            </>)}
          </Menu>
          </span>
        </div>,
        headerSlot,
      )}
      <header className="no-print border-b bg-card">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2">
          <Link to="/" className="shrink-0 text-sm font-medium text-muted-foreground hover:text-foreground max-sm:py-2">← All tools</Link>
          <p role="note" className="flex min-w-0 flex-1 items-start gap-1.5 text-xs text-muted-foreground">
            <Lock size={13} className="mt-0.5 shrink-0" />
            <span>Nothing you enter leaves this device or is saved. Closing this tab clears everything.<span className="hidden sm:inline"> Use Export CSV to keep a copy.</span></span>
          </p>
          {dirty && hasData && <span className="text-xs max-sm:w-full font-medium text-warning">Unsaved changes. Export CSV to keep them.</span>}
        </div>
      </header>

      <main className="no-print mx-auto max-w-7xl space-y-3 px-4 py-3">
          <>
        {personOpen && (
          <section className="panel fade-in space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-semibold">Young person's details</h2>
              <button type="button" className="btn h-8 px-2.5" onClick={() => setShowPerson(false)}><X size={14} /> Hide</button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="label" htmlFor="ref">Initials or reference (avoid full names)</label>
                <input id="ref" className="field" value={person.label} onChange={(e) => updatePerson({ label: e.target.value })} autoComplete="off" />
              </div>
              <MonthYearInput label="Date of birth" value={person.dob} onChange={(v) => updatePerson({ dob: v, dobPrecision: "month" })} />
              <div>
                <label className="label" htmlFor="prep">Prepared by</label>
                <input id="prep" className="field" value={person.preparedBy} onChange={(e) => updatePerson({ preparedBy: e.target.value })} autoComplete="off" />
              </div>
            </div>
          </section>
        )}


        {dragging && (
          <div className="rounded-xl border-2 border-dashed border-primary bg-accent/10 p-6 text-center text-sm">Drop CSV to import (read on this device only)</div>
        )}

        {!events.length && (
          <div className="panel space-y-3 text-center text-sm text-muted-foreground">
            <p>No events yet. Use the + button in the bar below<span className="hidden md:inline">, or drag a CSV file anywhere onto this page to import it</span>.</p>
            <button type="button" className="btn btn-primary" onClick={loadSample}><Sparkles size={15} /> Load a sample timeline</button>
          </div>
        )}
          </>
      </main>

      {showAdd && (
        <div className="no-print fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-overlay p-4" onClick={() => setShowAdd(false)}>
          <section id="add-event-panel" role="dialog" aria-modal="true" aria-label="Add an event" className="panel fade-in my-8 w-full max-w-2xl space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-bold">Add an event</h2>
              <button type="button" className="btn h-8 px-2.5" onClick={() => setShowAdd(false)}><X size={14} /> Close</button>
            </div>
            <QuickEntry hideHeading schoolStart={suggestSchoolStart(person, events)} onAdd={(ev) => { addQuick(ev); setShowAdd(false); }} onMore={() => { setShowAdd(false); setEditing("new"); }} />
          </section>
        </div>
      )}

      {hasData && (
      <div className="mx-auto max-w-7xl px-4 pb-4">
        {smallNotice && !listView && <SmallScreenNotice className="mb-3" onDismiss={() => setSmallNotice(false)} />}
        <div className="no-print flex justify-center">
          <label className="inline-flex items-center gap-1.5 text-sm">
            <span className="font-medium">View</span>
            <select className="field w-auto" value={screenView} onChange={(e) => setScreenView(e.target.value as TimelineView | "list")}>
              <option value="list">List</option>
              <option value="lanes">Simple (category lanes)</option>
              <option value="story">Story</option>
              <option value="numbered">Detailed (numbered)</option>
            </select>
          </label>
        </div>
        {listView && (
          <TimelineList ref={listRef} person={person} all={sorted} shown={shown} hidden={hidden} onHidden={setHidden} onEdit={(e) => setEditing(e)}
            onShowAll={() => { setHidden(new Set()); setHideLow(false); setCriticalOnly(false); setFocus("all"); }} />
        )}
        {/* The downloads and printing are made from the timeline, so behind the list it stays on the page, tucked away. */}
        <div className={listView ? "h-0 overflow-hidden print:h-auto print:overflow-visible" : undefined} aria-hidden={listView} {...(listView ? { inert: "" } : {})}>
        <ScrollFrame label="Timeline. Use the arrow buttons or arrow keys to scroll sideways.">
          <TimelineSheet ref={sheetRef} person={redact?.person ?? person} events={(redact ? events.map(redact.clean) : events).filter(byShow)} hidden={hidden} view={view} hideLow={hideLow} focus={focusRange} simple={simple} compactLabels={!busy} onSelect={(e) => setEditing(e)} />
        </ScrollFrame>
        </div>
        {events.length > 0 && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <button type="button" className="btn" aria-expanded={showSummary} aria-controls="summary-panel" onClick={() => setShowSummary((v) => !v)}>
              {showSummary ? <ChevronUp size={15} /> : <ChevronDown size={15} />} Summary
            </button>
            {!listView && <button type="button" className="btn" aria-expanded={showEvents} aria-controls="events-panel" onClick={() => setShowEvents((v) => !v)}>
              {showEvents ? <ChevronUp size={15} /> : <ChevronDown size={15} />} Events ({sorted.length})
            </button>}
            <span className="text-xs text-muted-foreground">{listView ? "Downloads and printing use the timeline layout. The PDF and HTML include this summary." : "Tucked away to save room on screen. The PDF and HTML downloads include both."}</span>
          </div>
        )}
        {events.length > 0 && (
          <div id="summary-panel" className={showSummary ? "mt-3 fade-in overflow-x-auto rounded-xl border shadow-card" : "h-0 overflow-hidden"} aria-hidden={!showSummary} {...(showSummary ? {} : { inert: "" })}>
            <TimelineSummary ref={summaryRef} person={redact?.person ?? person} events={events.filter((e) => byShow(e) && !hidden.has(e.category)).map(redact?.clean ?? ((e) => e))} />
          </div>
        )}
      </div>
      )}

      {sorted.length > 0 && showEvents && !listView && (
        <section id="events-panel" className="no-print fade-in mx-auto max-w-7xl px-4 pb-10">
          <h2 className="text-lg font-bold">Events ({sorted.length})</h2>
          <p className="mb-2 text-sm text-muted-foreground">Use Edit or Delete to correct an entry. You can also tap any event on the timeline to edit it.</p>
          <ul className="space-y-2 md:hidden">
            {sorted.map((e) => (
              <li key={e.id} className="panel flex flex-wrap items-start gap-3 border-l-4 p-3" style={{ borderLeftColor: `var(--cat-${e.category})` }}>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">{dateText(e)} · {catById(e.category).name}</p>
                  <p className="font-semibold">{displayLabel(e)}</p>
                  <p className="text-xs text-muted-foreground">{e.type} · <span className="capitalize">{e.significance}</span>{e.critical ? " · Critical event" : ""}</p><p className="text-xs text-muted-foreground">Wellbeing: {wellbeingOf(e).label} · practitioner judgement</p>
                </div>
                <div className="flex w-full gap-2">
                  <button className="btn h-10 flex-1" aria-label={`Edit ${e.label}`} onClick={() => setEditing(e)}><Pencil size={15} /> Edit</button>
                  <button className="btn btn-danger h-10 flex-1" aria-label={`Delete ${e.label}`} onClick={() => deleteEvent(e)}><Trash2 size={15} /> Delete</button>
                </div>
              </li>
            ))}
          </ul>
          <div className="hidden overflow-x-auto rounded-xl border bg-card shadow-card md:block">
            <table className="w-full text-sm">
              <thead className="bg-muted text-left text-xs"><tr>
                <th className="px-3 py-2">Date</th><th className="px-3 py-2">Category</th><th className="px-3 py-2">Type</th><th className="px-3 py-2">Label</th><th className="px-3 py-2">Significance</th><th className="px-3 py-2" />
              </tr></thead>
              <tbody>
                {sorted.map((e) => (
                  <tr key={e.id} className="border-t align-top">
                    <td className="whitespace-nowrap px-3 py-2">{dateText(e)}</td>
                    <td className="px-3 py-2"><span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: `var(--cat-${e.category})` }} />{catById(e.category).name}</span></td>
                    <td className="px-3 py-2">{e.type}</td>
                    <td className="px-3 py-2">{displayLabel(e)}{e.note && <div className="whitespace-pre-wrap text-xs text-muted-foreground">{e.note}</div>}<div className="text-xs text-muted-foreground">Wellbeing: {wellbeingOf(e).label} · practitioner judgement{e.wellbeingNote && <p className="whitespace-pre-wrap">{e.wellbeingNote}</p>}</div></td>
                    <td className="px-3 py-2 capitalize">{e.significance}{e.critical && <span className="ml-1.5 rounded-full bg-destructive px-1.5 py-0.5 text-[10px] font-bold normal-case text-destructive-foreground">Critical</span>}</td>
                    <td className="whitespace-nowrap px-3 py-2 text-right">
                      <button className="btn h-8 px-2.5" aria-label={`Edit ${e.label}`} onClick={() => setEditing(e)}><Pencil size={14} /> Edit</button>{" "}
                      <button className="btn btn-danger h-8 px-2.5" aria-label={`Delete ${e.label}`} onClick={() => deleteEvent(e)}><Trash2 size={14} /> Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      </>)}

      {mode === "intro" && (
        <Introduction
          hasData={hasData}
          onStart={() => setMode("guided")}
          onSkip={() => setMode("timeline")}
          onOpen={openFile}
          onDismissNotice={smallNotice ? () => setSmallNotice(false) : undefined}
          onSample={() => { loadSample(); setMode("timeline"); }}
        />
      )}
      {mode === "guided" && (
        <GuidedEntry key={entryKey} onStartOver={startOver} onExport={exportCSV} dirty={dirty} person={person} onPerson={updatePerson} events={events} onAdd={addQuick} onUpdate={saveEvent} step={step} onStep={setStep}
          onEdit={(e) => setEditing(e)} onDelete={deleteEvent}
          onSample={() => { loadSample(); setMode("timeline"); }}
          onFinish={() => {
            setMode("timeline");
            setTimeout(() => (listRef.current ?? sheetRef.current)?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
          }} />
      )}
      {editing && (
        <EventForm
          key={editing === "new" ? `new-${formSeq}` : editing.id}
          initial={editing === "new" ? stickyDraft() : editing}
          schoolStart={editing === "new" ? suggestSchoolStart(person, events) : ""}
          onClose={() => setEditing(null)}
          onSave={(ev) => { saveEvent(ev); setEditing(null); }}
          onSaveAndAnother={(ev) => { saveEvent(ev); setSticky({ category: ev.category, type: ev.type, significance: ev.significance }); setFormSeq((n) => n + 1); }}
          onDelete={editing === "new" ? undefined : () => { deleteEvent(editing as TimelineEvent); setEditing(null); }}
        />
      )}
      {htmlOpts && (
        <ExportOptionsDialog title="Export interactive HTML" confirmLabel="Save HTML file" opts={htmlOpts} onChange={setHtmlOpts} busy={busy}
          onCancel={() => setHtmlOpts(null)} onConfirm={() => { const o = htmlOpts; setHtmlOpts(null); exportHTML(o); }} />
      )}
      {pdfOpts && (
        <ExportOptionsDialog title="Export PDF report" confirmLabel="Save PDF report" opts={pdfOpts} onChange={setPdfOpts} busy={busy}
          onCancel={() => setPdfOpts(null)} onConfirm={() => { const o = pdfOpts; setPdfOpts(null); exportPagedPDF(o); }} />
      )}
      {pending && (
        <ImportPreview fileName={pending.name} result={pending.result} hasExisting={hasData} onCancel={() => setPending(null)} onConfirm={confirmImport} />
      )}
      <footer className="no-print mx-auto max-w-7xl px-4 pb-8 pt-2 text-xs text-muted-foreground">
        {mode === "timeline" && <TestingNotice className="mb-4" />}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-4">
          <Link className="underline hover:text-foreground" to="/privacy">Privacy Policy</Link>
          <Link className="underline hover:text-foreground" to="/faq">FAQs</Link>
          <span>© {new Date().getFullYear()} SEMH.co.uk</span>
        </div>
      </footer>
      {busy && <div role="status" className="no-print fixed left-1/2 top-4 z-[60] -translate-x-1/2 rounded-md bg-foreground px-4 py-2 text-sm text-background">Preparing your download. This can take a few seconds.</div>}
      {toast && (
        <div role="status" className={`no-print fixed max-sm:inset-x-4 sm:left-1/2 sm:-translate-x-1/2 ${mode === "guided" ? "z-[45] max-sm:bottom-32 sm:top-20" : mode === "intro" ? "z-50 bottom-32" : "z-[35] bottom-[calc(var(--bar-h,5rem)+0.75rem)]"} rounded-md bg-foreground px-4 py-2 text-sm text-background`}>
          {toast}
          {undoEvs.length > 0 && <button type="button" className="ml-3 font-semibold underline" onClick={undoDelete}>Undo</button>}
        </div>
      )}

      {mode === "timeline" && (
        <div ref={barRef} className="no-print fixed inset-x-0 bottom-0 z-40 border-t bg-card shadow-card">
          {showYears && hasData && (
            <div id="years-panel" role="dialog" aria-label="Choose years" className="fade-in absolute inset-x-0 bottom-full border-t bg-card shadow-card">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3">
                <span className="text-sm font-semibold">Show years</span>
                <select className="field w-auto" aria-label="From year" value={draftFrom} onChange={(e) => setDraftFrom(e.target.value)}>
                  {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <span className="text-sm">to</span>
                <select className="field w-auto" aria-label="To year" value={draftTo} onChange={(e) => setDraftTo(e.target.value)}>
                  {yearOptions.map((y) => <option key={y} value={y}>{y}</option>)}
                </select>
                <button type="button" className="btn btn-primary h-10" onClick={() => { setFromY(draftFrom); setToY(draftTo); setFocus("range"); setShowYears(false); }}>Show these years</button>
                <button type="button" className="btn h-10" onClick={() => setShowYears(false)}><X size={14} /> Cancel</button>
              </div>
            </div>
          )}
          {showFilters && hasData && (
            <div id="filters-panel" className="fade-in absolute inset-x-0 bottom-full max-h-[60vh] overflow-y-auto border-t bg-card shadow-card">
              <div className="mx-auto max-w-7xl space-y-3 px-4 py-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground">Tap a category to show or hide it. What you see here is what goes into downloads.</p>
                  <button type="button" className="btn h-8 px-2.5" onClick={() => setShowFilters(false)}><X size={14} /> Close</button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" aria-pressed={criticalOnly} onClick={() => setCriticalOnly((v) => !v)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm max-sm:min-h-10 font-semibold ${criticalOnly ? "border-destructive bg-destructive text-destructive-foreground" : "bg-card hover:bg-secondary"}`}>
                    <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-destructive text-[10px] font-black text-destructive-foreground" aria-hidden>!</span>
                    Critical events only
                  </button>
                  <button type="button" aria-pressed={hideLow} onClick={() => setHideLow((v) => !v)}
                    className={`rounded-full border px-3 py-1 text-sm max-sm:min-h-10 ${hideLow ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-secondary"}`}>
                    Hide low importance
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {CATEGORIES.map((c) => {
                    const on = !hidden.has(c.id);
                    return (
                      <button key={c.id} type="button" aria-pressed={on} onClick={() => toggleCat(c.id)}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-sm max-sm:min-h-10 transition-colors ${on ? "bg-card" : "bg-muted text-muted-foreground line-through opacity-70"}`}
                        style={on ? { borderColor: `var(--cat-${c.id})` } : undefined}>
                        <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: `var(--cat-${c.id})` }} />
                        {c.name}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
          <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-center gap-x-3 gap-y-2 px-4 py-2.5 max-sm:gap-x-2 max-sm:py-2">
            <button type="button" className="btn btn-primary h-11 w-11 justify-center p-0" aria-label="Add an event" title="Add an event" aria-controls="add-event-panel" onClick={() => setShowAdd(true)}>
              <Plus size={22} strokeWidth={2.6} />
            </button>
            {hasData && (<>
              <span className="inline-flex flex-wrap items-center gap-1.5 text-sm max-sm:min-w-0 max-sm:flex-1">
                <label className="inline-flex items-center gap-1.5 max-sm:w-full">
                  <span className="font-medium max-sm:sr-only">Focus</span>
                  <select className="field w-auto max-sm:min-w-0 max-sm:flex-1" value={focus} onChange={(e) => {
                    const v = e.target.value;
                    if (v === "pick" || v === "range") {
                      // Years are chosen in a pop-up, like Filters.
                      setDraftFrom(fromY || String(yearSpan[0])); setDraftTo(toY || String(yearSpan[1]));
                      setShowFilters(false); setShowYears(true);
                      return;
                    }
                    setFocus(v); setShowYears(false);
                  }}>
                    <option value="all">Whole timeline</option>
                    {dobYear !== null && AGE_BANDS.map((b, i) => <option key={b.name} value={`stage:${i}`}>{b.name} (age {b.from}–{b.to})</option>)}
                    {focus === "range" && fromY && toY && <option value="range">Custom ({Math.min(Number(fromY), Number(toY))}–{Math.max(Number(fromY), Number(toY))})</option>}
                    <option value="pick">Choose years…</option>
                  </select>
                </label>
              </span>
              <button type="button" className="btn h-10" aria-expanded={showFilters} aria-controls="filters-panel" onClick={() => { setShowYears(false); setShowFilters((v) => !v); }}>
                <SlidersHorizontal size={15} /> Filters
                {activeFilters > 0 && <span className="rounded-full bg-primary px-1.5 text-xs font-bold text-primary-foreground" aria-label={`${activeFilters} active`}>{activeFilters}</span>}
              </button>
            </>)}
          <span aria-hidden className="w-full sm:hidden" />{/* phones: downloads and saving go on a row of their own */}
          <Menu label="Download / Print" placement="top" align="right" wide icon={<Printer size={15} />} className="btn-strong">
            {(close) => (<>
              <div className="px-2.5 pb-2 pt-1">
                <span className="label">Paper size</span>
                <select className="field" value={paper} onChange={(e) => setPaper(e.target.value as "a4" | "a3")} aria-label="Paper size">
                  <option value="a4">A4 landscape</option><option value="a3">A3 landscape</option>
                </select>
              </div>
              <MenuItem icon={<FileText size={15} />} disabled={busy || !events.length} hint="Portrait pages: a few years of timeline with the event details underneath, then a summary. Best for long histories" onClick={() => { close(); setPdfOpts({ notes: true, ids: true, towns: true }); }}>Export PDF report (paged)</MenuItem>
              <MenuItem icon={<FileText size={15} />} disabled={busy} hint="The whole timeline on one landscape page, plus an event list and a summary" onClick={() => { close(); exportSimplePDF(); }}>Export PDF overview (one page)</MenuItem>
              <MenuItem icon={<Globe size={15} />} disabled={busy} hint="Full detail with dates and notes; opens offline in any browser" onClick={() => { close(); setHtmlOpts({ notes: true, ids: true, towns: true }); }}>Export detailed HTML</MenuItem>
              <MenuItem icon={<Printer size={15} />} onClick={() => { close(); print(); }}>Print</MenuItem>
            </>)}
          </Menu>
          <Menu label="Save / Load" placement="top" align="right" wide icon={<FileText size={15} />} className="btn-strong" badge={dirty && hasData ? <span className="h-2 w-2 rounded-full bg-warning" title="Unsaved changes" /> : null}>
              {(close) => (<>
                <MenuItem icon={<Download size={15} />} disabled={!hasData} hint={dirty && hasData ? "You have unsaved changes" : "Keep a copy on this device"} onClick={() => { close(); exportCSV(); }}>Export CSV</MenuItem>
                <MenuItem icon={<Upload size={15} />} hint="Open a chronology you saved earlier" onClick={() => { close(); openFile(); }}>Import CSV</MenuItem>
                <MenuItem icon={<FileText size={15} />} onClick={() => { close(); downloadBlob(templateCSV(), "timeline_template.csv"); }}>Download blank template</MenuItem>
                <MenuItem icon={<Sparkles size={15} />} hint="Fictional data for demonstrations and testing" onClick={() => { close(); loadSample(); }}>Load a sample timeline</MenuItem>
                <MenuItem icon={<Trash2 size={15} />} disabled={!hasData} hint="Clear the young person's details and every event" onClick={() => { close(); clearAll(); }}>Clear all</MenuItem>
              </>)}
            </Menu>
          </div>
        </div>
      )}
    </div>
  );
}
