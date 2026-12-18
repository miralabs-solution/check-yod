/**
 * Generates a URL-safe event slug when the user leaves the slug field blank.
 * Keeps ASCII words from the title if present, otherwise uses an event-date/random prefix.
 */
export function generateEventSlug(title: string, eventDate?: string): string {
  const ascii = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);

  const dateMatch = eventDate?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  const datePart = dateMatch ? `${dateMatch[1]}${dateMatch[2]}${dateMatch[3]}` : "";
  const rand = Math.random().toString(36).slice(2, 6);

  if (ascii.length >= 2) {
    return datePart ? `${ascii}-${datePart}` : `${ascii}-${rand}`;
  }
  return datePart ? `event-${datePart}-${rand}` : `event-${rand}`;
}

/**
 * Formats an event_date string into a readable Thai date-time string.
 * Supports ISO strings like "2026-11-14T18:00" or full ISO timestamps,
 * and falls back to the raw string for legacy free-text values.
 */
export function formatEventDate(rawDate: string): string {
  const trimmed = rawDate.trim();
  if (!trimmed) return "";

  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
  if (!match) {
    return trimmed;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hasTime = match[4] !== undefined && match[5] !== undefined;
  const hour = hasTime ? Number(match[4]) : 0;
  const minute = hasTime ? Number(match[5]) : 0;

  // Construct UTC timestamp representing Bangkok local wall time (+07:00)
  const date = new Date(Date.UTC(year, month - 1, day, hour - 7, minute));
  if (Number.isNaN(date.getTime())) {
    return trimmed;
  }

  const dateText = new Intl.DateTimeFormat("th-TH", {
    timeZone: "Asia/Bangkok",
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);

  if (!hasTime) {
    return dateText;
  }

  const hh = String(hour).padStart(2, "0");
  const mm = String(minute).padStart(2, "0");
  return `${dateText} เวลา ${hh}:${mm} น.`;
}
