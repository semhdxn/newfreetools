import type { ToolId } from './storage';

/**
 * Central switchboard for ads and affiliate products.
 *
 * Ads and recommended (affiliate) products are never shown on the Pupil
 * Voice route — it's completed directly by the child, so it's kept
 * completely free of monetisation, on every screen (input and results).
 */
const ADS_EXCLUDED_TOOLS: ToolId[] = ['student-voice'];

export function adsEnabledFor(toolId: ToolId): boolean {
  return !ADS_EXCLUDED_TOOLS.includes(toolId);
}

/**
 * Full-page "ad then Continue" screens were removed: Google doesn't allow its
 * ads on screens with no publisher content. For a full-screen ad between
 * pages, turn on vignette ads under Auto ads in the AdSense dashboard instead.
 */

/**
 * AdSense ad units, one per placement so AdSense reports show which
 * placement earns. (The old shared unit 5091818809 is no longer used.)
 */
export const ADSENSE_CLIENT_ID = 'ca-pub-7172412637015998';
export const ADSENSE_SLOTS = {
  /** Home page — FREETOOLS1. */
  homeBanner: '4968952611',
  /** Questionnaire / input screens of each tool — FREETOOLS2. */
  inputBanner: '5031009287',
  /** Results screens of each tool — FREETOOLS3. */
  resultsBanner: '3717927613',
};

/** True once real AdSense IDs have been filled in above. */
export const ADSENSE_CONFIGURED = Boolean(ADSENSE_CLIENT_ID);
