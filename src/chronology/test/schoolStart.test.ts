import { describe, expect, it } from "vitest";
import { receptionStart, suggestSchoolStart } from "@/chronology/lib/schoolStart";
import type { TimelineEvent } from "@/chronology/lib/timeline";

const born = (dob: string, dobPrecision: "day" | "month" | "year" = "month") => ({ dob, dobPrecision });

describe("School start from date of birth", () => {
  it("uses the September after they turn 4, with the 1 September cut-off", () => {
    expect(receptionStart(born("2012-01-01"))).toBe("2016-09-01");
    expect(receptionStart(born("2012-08-31", "day"))).toBe("2016-09-01");
    expect(receptionStart(born("2012-09-01", "day"))).toBe("2017-09-01");
    expect(receptionStart(born("2012-12-01"))).toBe("2017-09-01");
  });
  it("gives nothing without a birth month", () => {
    expect(receptionStart(born(""))).toBe("");
    expect(receptionStart(born("2012-01-01", "year"))).toBe("");
  });
  it("suggests nothing if already recorded or still to come", () => {
    expect(suggestSchoolStart(born("2012-03-01"), [], "2026-01-01")).toBe("2016-09-01");
    expect(suggestSchoolStart(born("2012-03-01"), [{ type: "Started school" } as TimelineEvent], "2026-01-01")).toBe("");
    expect(suggestSchoolStart(born("2024-03-01"), [], "2026-01-01")).toBe("");
  });
});
