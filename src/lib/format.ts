/**
 * Display helpers for money and time. Amounts arrive as integer paise; times as UTC ISO strings. Everything is shown
 * in rupees and India time, whatever the browser's own time zone.
 */

const rupees = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** 1234550 → "₹12,345.50". Integer maths first, so no float rounding creeps in. */
export function formatPaise(paise: number): string {
  const sign = paise < 0 ? "−" : "";
  const abs = Math.abs(Math.trunc(paise));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  return `${sign}₹${rupees.format(whole).replace(/\.00$/, "")}.${String(fraction).padStart(2, "0")}`;
}

/** Largest amount the money inputs accept: ₹10,000 crore, as the server's bank check does. */
export const MAX_INPUT_PAISE = 1e15;

/**
 * Typed rupees → integer paise, by string parsing (never float maths): "12,34,567.8" → 123456780. Commas and spaces
 * are ignored; at most two decimals. Returns null for anything else, a negative number, or more than MAX_INPUT_PAISE.
 */
export function parseRupeesToPaise(text: string): number | null {
  const cleaned = text.replace(/[,\s₹]/g, "");
  const match = /^(\d+)(?:\.(\d{0,2}))?$/.exec(cleaned);
  if (!match) return null;
  const paise = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(paise) && paise <= MAX_INPUT_PAISE ? paise : null;
}

const dateTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: "Asia/Kolkata",
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
});

/** UTC ISO → "25 Dec 2026, 03:45:10 pm" in India time. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "—" : dateTime.format(date);
}

/** Today's date in India, as the back office's date filters expect it: "2026-12-25". */
export function istToday(): string {
  return new Date(Date.now() + 330 * 60 * 1000).toISOString().slice(0, 10);
}

/** Saves a downloaded file. */
export function saveBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
