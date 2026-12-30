import { addDays, differenceInCalendarDays, format, parseISO } from "date-fns";
import { id } from "date-fns/locale";

/** Tanggal kalender lokal, "2026-12-29". Waktu, "2026-12-29T08:42:00", juga lokal dan tanpa zona. */
export type DayString = string;
export type LocalDateTime = string;

export const toDay = (date: Date): DayString => format(date, "yyyy-MM-dd");
export const toDateTime = (date: Date): LocalDateTime => format(date, "yyyy-MM-dd'T'HH:mm:ss");
export const today = (): DayString => toDay(new Date());
export const now = (): LocalDateTime => toDateTime(new Date());
export const dayOf = (value: LocalDateTime): DayString => value.slice(0, 10);

export const shiftDay = (day: DayString, amount: number): DayString =>
  toDay(addDays(parseISO(day), amount));
export const daysBetween = (from: DayString, to: DayString): number =>
  differenceInCalendarDays(parseISO(dayOf(to)), parseISO(dayOf(from)));

export function eachDay(from: DayString, to: DayString): DayString[] {
  const total = daysBetween(from, to);
  return total < 0 ? [] : Array.from({ length: total + 1 }, (_, i) => shiftDay(from, i));
}

const fmt = (value: string, pattern: string) => format(parseISO(value), pattern, { locale: id });

/** 29 Des 2026 */
export const formatDate = (value: string) => fmt(value, "d MMM yyyy");
/** 29 Des */
export const formatShortDate = (value: string) => fmt(value, "d MMM");
/** Selasa, 29 Des 2026 */
export const formatLongDate = (value: string) => fmt(value, "EEEE, d MMM yyyy");
/** 08.42 */
export const formatTime = (value: LocalDateTime) => fmt(value, "HH.mm");
/** 29 Des, 08.42 */
export const formatDateTime = (value: LocalDateTime) => fmt(value, "d MMM, HH.mm");
/** Sel */
export const formatWeekday = (value: string) => fmt(value, "EEEE").slice(0, 3);
/** Desember 2026 */
export const formatMonth = (value: string) => fmt(value, "MMMM yyyy");

/** 1-29 Des 2026, atau 22 Des 2026-4 Jan 2027 kalau beda bulan. */
export function formatRange(from: DayString, to: DayString): string {
  if (from === to) return formatDate(from);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${fmt(from, "d")}-${formatDate(to)}`;
  if (from.slice(0, 4) === to.slice(0, 4)) return `${formatShortDate(from)}-${formatDate(to)}`;
  return `${formatDate(from)}-${formatDate(to)}`;
}

/** Hari ini, 08.42 / Kemarin, 16.20 / 27 Des, 14.30 / 12 Okt 2026 */
export function formatRelative(value: LocalDateTime, todayDay: DayString = today()): string {
  const diff = daysBetween(dayOf(value), todayDay);
  if (diff === 0) return `Hari ini, ${formatTime(value)}`;
  if (diff === 1) return `Kemarin, ${formatTime(value)}`;
  if (diff > 1 && diff < 30) return formatDateTime(value);
  return formatDate(value);
}

export function greeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 11) return "Selamat pagi";
  if (hour < 15) return "Selamat siang";
  if (hour < 18) return "Selamat sore";
  return "Selamat malam";
}
