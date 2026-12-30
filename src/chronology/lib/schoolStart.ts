import { todayISO, type Person, type TimelineEvent } from "@/chronology/lib/timeline";

export const STARTED_SCHOOL = "Started school";
export const SCHOOL_START_HINT = "Worked out from their date of birth: the usual Reception start in England. Change it if they started at a different time.";

/**
 * The usual Reception start in England: the September after a child turns 4.
 * School years run 1 September to 31 August, so September to December birthdays start a calendar year later.
 * Returns "YYYY-09-01", or "" when only a birth year is known or there is no date of birth.
 */
export function receptionStart({ dob, dobPrecision }: Pick<Person, "dob" | "dobPrecision">): string {
  if (!dob || dobPrecision === "year") return "";
  const [y = 0, m = 0] = dob.split("-").map(Number);
  if (!y || !m) return "";
  return `${y + (m >= 9 ? 5 : 4)}-09-01`;
}

/** Date to pre-fill for a new "Started school" event. None if one is already recorded or the date is still to come. */
export function suggestSchoolStart(person: Pick<Person, "dob" | "dobPrecision">, events: TimelineEvent[], today = todayISO()): string {
  if (events.some((e) => e.type === STARTED_SCHOOL)) return "";
  const start = receptionStart(person);
  return start && start <= today ? start : "";
}
