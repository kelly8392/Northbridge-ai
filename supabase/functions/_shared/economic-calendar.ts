const BLS_ICS_URL = "https://www.bls.gov/schedule/news_release/bls.ics";
const BLS_SCHEDULE_URL = "https://www.bls.gov/schedule/news_release/";

function unfoldIcsLines(raw: string): string[] {
  const physical = raw.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  const lines: string[] = [];
  for (const line of physical) {
    if ((line.startsWith(" ") || line.startsWith("\t")) && lines.length) {
      lines[lines.length - 1] += line.slice(1);
    } else if (line) {
      lines.push(line);
    }
  }
  return lines;
}

function decodeIcsText(value: string): string {
  return value.replace(/\\n/gi, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\").trim();
}

function propertyValue(lines: string[], propertyName: string): { value: string; params: string } | null {
  const line = lines.find((entry) => entry.slice(0, entry.indexOf(":")).split(";")[0].toUpperCase() === propertyName);
  if (!line) return null;
  const separator = line.indexOf(":");
  return { value: line.slice(separator + 1), params: line.slice(0, separator) };
}

function localDateTimeToUtc(value: string, timezone: string): string {
  const match = /^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})$/.exec(value);
  if (!match) throw new Error("Unsupported local calendar datetime: " + value);
  const target = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4]), Number(match[5]), Number(match[6]));
  let candidate = target;
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  });
  for (let attempt = 0; attempt < 3; attempt++) {
    const parts = formatter.formatToParts(new Date(candidate));
    const part = (type: string) => Number(parts.find((item) => item.type === type)?.value ?? 0);
    const represented = Date.UTC(part("year"), part("month") - 1, part("day"), part("hour"), part("minute"), part("second"));
    candidate += target - represented;
  }
  if (!Number.isFinite(candidate)) throw new Error("Could not convert calendar timezone.");
  return new Date(candidate).toISOString();
}

function canonicalTimezone(value: string): string {
  const aliases: Record<string,string> = {
    "US-Eastern": "America/New_York", "US/Eastern": "America/New_York",
    "US-Central": "America/Chicago", "US/Central": "America/Chicago",
    "US-Mountain": "America/Denver", "US/Mountain": "America/Denver",
    "US-Pacific": "America/Los_Angeles", "US/Pacific": "America/Los_Angeles",
  };
  return aliases[value] ?? value;
}

function parseIcsStart(start: { value: string; params: string }): { scheduledAt: string; timezone: string; isAllDay: boolean } {
  const tzMatch = /(?:^|;)TZID=([^;]+)/i.exec(start.params);
  const timezone = canonicalTimezone(tzMatch?.[1] ?? "America/New_York");
  if (/^\d{8}Z$/.test(start.value)) {
    const value = start.value.slice(0, 8);
    return { scheduledAt: new Date(Date.UTC(Number(value.slice(0,4)), Number(value.slice(4,6))-1, Number(value.slice(6,8)))).toISOString(), timezone: "UTC", isAllDay: true };
  }
  if (/^\d{8}$/.test(start.value)) {
    const value = start.value;
    return { scheduledAt: localDateTimeToUtc(value + "T000000", timezone), timezone, isAllDay: true };
  }
  if (/^\d{8}T\d{6}Z$/.test(start.value)) {
    const value = start.value.slice(0, 15);
    const iso = value.slice(0,4)+"-"+value.slice(4,6)+"-"+value.slice(6,8)+"T"+value.slice(9,11)+":"+value.slice(11,13)+":"+value.slice(13,15)+"Z";
    return { scheduledAt: new Date(iso).toISOString(), timezone: "UTC", isAllDay: false };
  }
  return { scheduledAt: localDateTimeToUtc(start.value, timezone), timezone, isAllDay: false };
}

export function parseBlsCalendarIcs(raw: string, nowMs = Date.now()) {
  if (!raw.includes("BEGIN:VCALENDAR")) throw new Error("BLS calendar response is not a valid iCalendar document.");
  const lines = unfoldIcsLines(raw);
  const events: any[] = [];
  let current: string[] | null = null;
  for (const line of lines) {
    if (line.toUpperCase() === "BEGIN:VEVENT") { current = []; continue; }
    if (line.toUpperCase() === "END:VEVENT") {
      if (current) {
        const summary = propertyValue(current, "SUMMARY");
        const start = propertyValue(current, "DTSTART");
        const uid = propertyValue(current, "UID");
        const description = propertyValue(current, "DESCRIPTION");
        const url = propertyValue(current, "URL");
        const status = propertyValue(current, "STATUS");
        if (summary && start) {
          const parsed = parseIcsStart(start);
          const scheduledMs = Date.parse(parsed.scheduledAt);
          if (scheduledMs >= nowMs - 24 * 60 * 60 * 1000 && scheduledMs <= nowMs + 180 * 24 * 60 * 60 * 1000) {
            const title = decodeIcsText(summary.value).slice(0, 300);
            const externalId = decodeIcsText(uid?.value ?? (parsed.scheduledAt + ":" + title)).slice(0, 500);
            const sourceUrl = url ? decodeIcsText(url.value) : BLS_SCHEDULE_URL;
            events.push({
              provider_key: "bls-calendar",
              external_id: externalId,
              title,
              scheduled_at: parsed.scheduledAt,
              source_timezone: parsed.timezone,
              is_all_day: parsed.isAllDay,
              country: "US",
              region: "United States",
              currency: ["USD"],
              event_type: "economic_release",
              importance: "unrated",
              is_cancelled: status?.value.toUpperCase() === "CANCELLED",
              updated_at: new Date().toISOString(),
              source_url: sourceUrl.startsWith("https://") ? sourceUrl : BLS_SCHEDULE_URL,
              description: description ? decodeIcsText(description.value).slice(0, 2000) : null,
            });
          }
        }
      }
      current = null;
      continue;
    }
    if (current) current.push(line);
  }
  const unique = new Map<string, any>();
  for (const event of events) unique.set(event.external_id, event);
  return Array.from(unique.values());
}

export async function syncBlsEconomicCalendar(ctx: any) {
  const startedAt = new Date().toISOString();
  const { data: run, error: runError } = await ctx.supabaseAdmin
    .from("market_calendar_sync_runs")
    .insert({ provider_key: "bls-calendar", status: "offline", started_at: startedAt })
    .select("id").single();
  if (runError) throw runError;
  try {
    const response = await fetch(BLS_ICS_URL, {
      headers: { Accept: "text/calendar,text/plain;q=0.9,*/*;q=0.8", "User-Agent": "NorthbridgeMarketCalendar/1.0" },
      signal: AbortSignal.timeout(20000),
    });
    if (!response.ok) throw new Error("BLS calendar HTTP " + response.status);
    const raw = await response.text();
    const events = parseBlsCalendarIcs(raw);
    if (!events.length) throw new Error("BLS calendar returned no upcoming events in the supported window.");
    const now = new Date().toISOString();
    const coverageEndMs = Math.max(...events.map((event:any)=>Date.parse(event.scheduled_at)));
    const horizon = new Date(coverageEndMs).toISOString();
    const { error: cancelError } = await ctx.supabaseAdmin.from("market_economic_events")
      .update({ is_cancelled: true, updated_at: now })
      .eq("provider_key", "bls-calendar").gte("scheduled_at", now).lte("scheduled_at", horizon);
    if (cancelError) throw cancelError;
    let upserted = 0;
    for (let offset = 0; offset < events.length; offset += 100) {
      const { error } = await ctx.supabaseAdmin.from("market_economic_events")
        .upsert(events.slice(offset, offset + 100), { onConflict: "provider_key,external_id" });
      if (error) throw error;
      upserted += events.slice(offset, offset + 100).length;
    }
    const completedAt = new Date().toISOString();
    const { error: updateError } = await ctx.supabaseAdmin.from("market_calendar_sync_runs")
      .update({ status: "healthy", events_received: events.length, events_upserted: upserted, error_summary: null, completed_at: completedAt })
      .eq("id", run.id);
    if (updateError) throw updateError;
    await ctx.supabaseAdmin.from("audit_events").insert({
      actor_user_id: null, event_type: "economic_calendar_ingestion",
      details: { provider: "bls-calendar", events_received: events.length, events_upserted: upserted, source_url: BLS_ICS_URL },
    });
    return { provider: "U.S. Bureau of Labor Statistics", status: "healthy", events_received: events.length, events_upserted: upserted };
  } catch (error) {
    const message = error instanceof Error ? error.message : "BLS calendar ingestion failed.";
    await ctx.supabaseAdmin.from("market_calendar_sync_runs")
      .update({ status: "offline", error_summary: message.slice(0, 1000), completed_at: new Date().toISOString() })
      .eq("id", run.id);
    return { provider: "U.S. Bureau of Labor Statistics", status: "offline", events_received: 0, events_upserted: 0, error: message };
  }
}
