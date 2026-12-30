import { describe, expect, it } from "vitest";
import { ageInYear, shownEvents, type TimelineEvent } from "@/chronology/lib/timeline";

const ev = (id: string, p: Partial<TimelineEvent>): TimelineEvent => ({
  id, category: "family", type: "Other", label: id, location: "", start: "2018-06-01", startPrecision: "month", end: "", endPrecision: "month",
  ongoing: false, approximate: false, significance: "medium", note: "", ...p,
});
const ids = (l: TimelineEvent[]) => l.map((e) => e.id).join(" ");
const events = [
  ev("late", { start: "2022-05-01", critical: true }),
  ev("early", { start: "2015-01-01", significance: "low" }),
  ev("home", { start: "2016-01-01", ongoing: true, category: "living" }),
  ev("school", { start: "2014-09-01", end: "2021-07-01", category: "education" }),
];
const none = new Set<string>();

describe("Events shown on screen and in downloads", () => {
  it("puts them in date order", () => expect(ids(shownEvents(events, { hidden: none }))).toBe("school early home late"));
  it("applies the filters", () => {
    expect(ids(shownEvents(events, { hidden: new Set(["family"]) }))).toBe("school home");
    expect(ids(shownEvents(events, { hidden: none, hideLow: true }))).toBe("school home late");
    expect(ids(shownEvents(events, { hidden: none, criticalOnly: true }))).toBe("late");
  });
  it("keeps events that began earlier but run into the years in focus, including ongoing ones", () => {
    expect(ids(shownEvents(events, { hidden: none, focus: [2020, 2022] }))).toBe("school home");
  });
});

describe("Age beside each year", () => {
  it("is the age reached that year, and nothing before birth or without a date of birth", () => {
    expect(ageInYear("2012-03-01", 2018)).toBe(6);
    expect(ageInYear("2012-03-01", 2012)).toBe(0);
    expect(ageInYear("2012-03-01", 2010)).toBeNull();
    expect(ageInYear("", 2018)).toBeNull();
  });
});
