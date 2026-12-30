const integer = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
const oneDecimal = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 });

export const formatNumber = (value: number) => integer.format(value);
export const formatDecimal = (value: number) => oneDecimal.format(value);
export const formatRupiah = (value: number) => `Rp ${integer.format(Math.round(value))}`;
export const formatPercent = (value: number) => `${oneDecimal.format(value)}%`;

/** Rp 186,3 jt untuk angka besar, Rp 200 ribu untuk ratusan ribu. */
export function formatRupiahShort(value: number): string {
  if (value >= 1_000_000) return `Rp ${oneDecimal.format(value / 1_000_000)} jt`;
  if (value >= 1_000) return `Rp ${integer.format(value / 1_000)} ribu`;
  return formatRupiah(value);
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]!.toUpperCase())
    .join("");

export const firstName = (name: string) => name.split(" ")[0] ?? name;

/** Kimia Farma, Kalbe Farma, 2 lainnya */
export function joinNames(names: string[], max = 2): string {
  if (names.length <= max) return names.join(", ");
  return `${names.slice(0, max).join(", ")}, ${names.length - max} lainnya`;
}

export const shortPoNumber = (number: string) => number.replace(/^PO-\d{4}-/, "PO-");

/** "27 Des, 14.30" tetap, "Kemarin, 14.30" jadi "kemarin, 14.30". Untuk di tengah kalimat. */
export const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);
