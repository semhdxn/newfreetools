/**
 * The export libraries are large, so they are split out of the main bundle. A deploy deletes the old
 * hashed files, so a tab left open across one could no longer fetch them when the user came to export.
 * The chronology only lives in memory, so reloading to recover would lose it. Instead the files are
 * fetched soon after the page opens; once loaded, the browser keeps them for the life of the tab.
 */
export class ExportLoadError extends Error {
  constructor() {
    super("The export files could not be loaded. Check your connection and try again. If it still fails, the site has probably been updated: export a CSV first, then refresh this page and import the CSV.");
    this.name = "ExportLoadError";
  }
}

const load = <T,>(imp: () => Promise<T>) => () => imp().catch((err) => { console.error("Export module failed to load:", err); throw new ExportLoadError(); });

export const loadJsPdf = load(() => import("jspdf"));
export const loadHtmlToImage = load(() => import("html-to-image"));
export const loadPagedPdf = load(() => import("@/chronology/lib/pagedPdf"));

/** Fetch everything up front. A failure here is silent: the export tries again when it is used. */
export const warmExportModules = () => Promise.allSettled([loadJsPdf(), loadHtmlToImage(), loadPagedPdf()]);
