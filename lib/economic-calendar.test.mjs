import test from "node:test";
import assert from "node:assert/strict";
import { parseBlsCalendarIcs } from "../supabase/functions/_shared/economic-calendar.ts";

const now = Date.parse("2027-01-02T00:00:00.000Z");
const calendar = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:bls-employment-20270108@example.gov
DTSTART;TZID=America/New_York:20270108T083000
SUMMARY:Employment Situation
DESCRIPTION:Monthly employment release\\nOfficial BLS calendar
URL:https://www.bls.gov/news.release/empsit.htm
END:VEVENT
BEGIN:VEVENT
UID:bls-cpi-20270113@example.gov
DTSTART:20270113T133000Z
SUMMARY:Consumer Price Index
END:VEVENT
BEGIN:VEVENT
UID:bls-date-only-20270120@example.gov
DTSTART;VALUE=DATE:20270120
SUMMARY:Scheduled release date only
END:VEVENT
BEGIN:VEVENT
UID:bls-cancelled-20270122@example.gov
DTSTART;TZID=America/New_York:20270122T100000
SUMMARY:Cancelled release
STATUS:CANCELLED
END:VEVENT
END:VCALENDAR`;

test("parses a New York local release time into UTC", () => {
  const events = parseBlsCalendarIcs(calendar, now);
  const event = events.find((item) => item.title === "Employment Situation");
  assert.equal(event?.scheduled_at, "2027-01-08T13:30:00.000Z");
  assert.equal(event?.source_timezone, "America/New_York");
  assert.equal(event?.importance, "unrated");
});

test("preserves explicit UTC release times", () => {
  const events = parseBlsCalendarIcs(calendar, now);
  const event = events.find((item) => item.title === "Consumer Price Index");
  assert.equal(event?.scheduled_at, "2027-01-13T13:30:00.000Z");
  assert.equal(event?.source_timezone, "UTC");
});

test("marks date-only releases without inventing a publication time", () => {
  const events = parseBlsCalendarIcs(calendar, now);
  const event = events.find((item) => item.title === "Scheduled release date only");
  assert.equal(event?.is_all_day, true);
  assert.equal(event?.scheduled_at, "2027-01-20T05:00:00.000Z");
});

test("rejects invalid iCalendar payloads", () => {
  assert.throws(() => parseBlsCalendarIcs("not a calendar", now), /valid iCalendar/);
});


test("preserves cancelled status from the official calendar", () => {
  const events = parseBlsCalendarIcs(calendar, now);
  const event = events.find((item) => item.title === "Cancelled release");
  assert.equal(event?.is_cancelled, true);
});
