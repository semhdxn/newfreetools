import { describe, expect, it } from "vitest";
import { matchTowns } from "@/chronology/lib/locations";

describe("matchTowns", () => {
  it("suggests nothing before 3 letters", () => {
    for (const q of ["", "l", "le", "le ", "s t"]) expect(matchTowns(q)).toEqual([]);
  });
  it("matches from 3 letters, ignoring case and hyphens", () => {
    expect(matchTowns("LEE")).toEqual(["Leeds"]);
    expect(matchTowns("stoke on")).toEqual(["Stoke-on-Trent"]);
  });
  it("matches later words in a name", () => expect(matchTowns("tyn")).toEqual(["Newcastle upon Tyne"]));
  it("stops suggesting once the town is fully typed", () => expect(matchTowns("Leeds")).toEqual([]));
});
