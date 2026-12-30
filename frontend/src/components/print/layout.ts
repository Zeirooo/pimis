/**
 * Mesin tata letak dokumen. Isi laporan disusun sekali menjadi bentuk sederhana dalam milimeter,
 * lalu bentuk yang sama digambar ke pratinjau, kertas, dan PDF. Hasilnya selalu sama.
 */
export type Align = "left" | "right" | "center";

export type PrintBlock =
  | { type: "stats"; items: { label: string; value: string; note?: string }[] }
  | {
      type: "bars";
      title: string;
      note?: string;
      points: { label: string; sub?: string; value: number; kind: "past" | "now" | "predicted" }[];
      format?: (value: number) => string;
    }
  | {
      type: "ranks";
      columns: { title: string; rows: { name: string; value: number; text: string }[] }[];
    }
  | {
      type: "table";
      title?: string;
      /** `width` adalah perbandingan, bukan ukuran. */
      columns: { label: string; width: number; align?: Align }[];
      rows: string[][];
      foot?: string[];
      empty?: string;
    }
  | { type: "text"; title?: string; lines: string[] }
  | { type: "facts"; items: [string, string][] }
  | { type: "signatures"; left: string; name: string; right: string };

export interface PrintDoc {
  title: string;
  subtitle: string;
  fileName: string;
  blocks: PrintBlock[];
}

export interface PrintMeta {
  printedAt: string;
  printedBy: string;
  sample: boolean;
}

export type Paper = "tegak" | "mendatar";
export const paperSize = (paper: Paper) =>
  paper === "tegak" ? { width: 210, height: 297 } : { width: 297, height: 210 };

export const ink = {
  text: "#18200f",
  muted: "#5a654f",
  line: "#d5dccb",
  fill: "#f2f5ec",
  brand: "#2c4f1b",
  sage: "#8a957d",
};
type Ink = keyof typeof ink;

export type Shape =
  | {
      kind: "text";
      x: number;
      y: number;
      text: string;
      size: number;
      bold: boolean;
      color: Ink;
      align: Align;
    }
  | { kind: "rect"; x: number; y: number; w: number; h: number; fill?: Ink; dashed?: boolean }
  | { kind: "line"; x1: number; y1: number; x2: number; y2: number; color: Ink }
  | { kind: "logo"; x: number; y: number; size: number };

/** Lebar teks dalam milimeter. */
export type Measure = (text: string, size: number, bold: boolean) => number;

const M = 14;
const PT = 0.3528;

export function layoutDocument(
  doc: PrintDoc,
  meta: PrintMeta,
  paper: Paper,
  measure: Measure,
): Shape[][] {
  const { width, height } = paperSize(paper);
  const inner = width - M * 2;
  const bottom = height - 18;
  const pages: Shape[][] = [];
  let page: Shape[] = [];
  let y = 0;

  const text = (
    value: string,
    x: number,
    baseline: number,
    size: number,
    options: { bold?: boolean; color?: Ink; align?: Align } = {},
  ) =>
    page.push({
      kind: "text",
      x,
      y: baseline,
      text: value,
      size,
      bold: options.bold ?? false,
      color: options.color ?? "text",
      align: options.align ?? "left",
    });
  const rule = (at: number, color: Ink = "line", x1 = M, x2 = width - M) =>
    page.push({ kind: "line", x1, y1: at, x2, y2: at, color });

  const fit = (value: string, size: number, bold: boolean, max: number): string => {
    if (measure(value, size, bold) <= max) return value;
    let cut = value;
    while (cut.length > 1 && measure(`${cut}...`, size, bold) > max) cut = cut.slice(0, -1);
    return `${cut.trimEnd()}...`;
  };
  const wrap = (value: string, size: number, max: number): string[] => {
    const lines: string[] = [];
    let line = "";
    for (const word of value.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (line && measure(next, size, false) > max) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    return lines;
  };

  const startPage = (first: boolean) => {
    page = [];
    pages.push(page);
    page.push({ kind: "logo", x: M, y: 12, size: 9 });
    text("PIMIS", M + 12, 16, 10, { bold: true });
    text("Instalasi Farmasi", M + 12, 20, 7.5, { color: "muted" });
    text(`Dicetak ${meta.printedAt}`, width - M, 16, 7.5, { color: "muted", align: "right" });
    text(meta.printedBy, width - M, 20, 7.5, { bold: true, align: "right" });
    rule(25, "text");
    y = 32;
    if (first) {
      text(doc.title, M, y + 3, 16, { bold: true });
      text(doc.subtitle, M, y + 9, 8.5, { color: "muted" });
      y += 17;
    }
  };
  const room = (needed: number) => {
    if (y + needed > bottom) startPage(false);
  };
  const heading = (title: string, note?: string) => {
    text(title, M, y + 3.5, 10, { bold: true });
    if (note) text(note, width - M, y + 3.5, 7.5, { color: "muted", align: "right" });
    y += 8;
  };

  startPage(true);

  for (const block of doc.blocks) {
    if (block.type === "stats") {
      room(22);
      const w = inner / block.items.length;
      block.items.forEach((item, i) => {
        const x = M + i * w + (i ? 4 : 0);
        const max = w - 6;
        if (i)
          page.push({
            kind: "line",
            x1: M + i * w,
            y1: y,
            x2: M + i * w,
            y2: y + 16,
            color: "line",
          });
        text(fit(item.label, 7.5, false, max), x, y + 3, 7.5, { color: "muted" });
        text(fit(item.value, 13, true, max), x, y + 9, 13, { bold: true });
        if (item.note) text(fit(item.note, 7, false, max), x, y + 14, 7, { color: "muted" });
      });
      y += 23;
    } else if (block.type === "facts") {
      const half = inner / 2;
      block.items.forEach(([label, value], i) => {
        if (i % 2 === 0) room(8);
        const x = M + (i % 2) * half;
        text(label, x, y + 3, 7.5, { color: "muted" });
        text(fit(value, 9, true, half - 34), x + 30, y + 3, 9, { bold: true });
        if (i % 2 === 1 || i === block.items.length - 1) y += 6.5;
      });
      y += 5;
    } else if (block.type === "bars") {
      room(66);
      heading(block.title, block.note);
      const chart = 40;
      const top = y + 5;
      const base = top + chart;
      const max = Math.max(...block.points.map((p) => p.value), 1);
      const step = inner / Math.max(block.points.length, 1);
      const w = Math.min(step * 0.72, 12);
      const size = block.points.length > 20 ? 5.5 : 7;
      const show = block.format ?? String;
      block.points.forEach((point, i) => {
        const center = M + i * step + step / 2;
        const h = (point.value / max) * chart;
        page.push({
          kind: "rect",
          x: center - w / 2,
          y: base - h,
          w,
          h,
          fill: point.kind === "past" ? "sage" : point.kind === "now" ? "brand" : "fill",
          dashed: point.kind === "predicted",
        });
        const bold = point.kind === "now";
        text(show(point.value), center, base - h - 1.2, size, { align: "center", bold });
        text(point.label, center, base + 3.6, size, { align: "center", color: "muted", bold });
        if (point.sub)
          text(point.sub, center, base + 6.6, size, { align: "center", color: "muted" });
      });
      rule(base, "sage");
      y = base + 14;
    } else if (block.type === "ranks") {
      const gap = 10;
      const w = (inner - gap * (block.columns.length - 1)) / block.columns.length;
      const rows = Math.max(...block.columns.map((c) => c.rows.length), 0);
      room(rows * 6 + 14);
      block.columns.forEach((column, i) => {
        const x = M + i * (w + gap);
        text(column.title, x, y + 3.5, 10, { bold: true });
        const max = Math.max(...column.rows.map((r) => r.value), 1);
        column.rows.forEach((row, r) => {
          const at = y + 10 + r * 6;
          const barX = x + w * 0.45;
          const barW = w * 0.38;
          text(fit(row.name, 8, false, w * 0.43), x, at + 1, 8);
          page.push({ kind: "rect", x: barX, y: at - 1.2, w: barW, h: 2.2, fill: "fill" });
          page.push({
            kind: "rect",
            x: barX,
            y: at - 1.2,
            w: (row.value / max) * barW,
            h: 2.2,
            fill: "brand",
          });
          text(row.text, x + w, at + 1, 8, { align: "right", bold: true });
        });
      });
      y += rows * 6 + 16;
    } else if (block.type === "table") {
      const share = block.columns.reduce((sum, c) => sum + c.width, 0);
      const widths = block.columns.map((c) => (c.width / share) * inner);
      const at = (index: number) => M + widths.slice(0, index).reduce((a, b) => a + b, 0);
      const row = (cells: string[], bold: boolean, color: Ink) =>
        cells.forEach((value, i) => {
          const align = block.columns[i]?.align ?? "left";
          const w = widths[i]!;
          const x =
            align === "right" ? at(i) + w - 2 : align === "center" ? at(i) + w / 2 : at(i) + 2;
          text(fit(value, 8, bold, w - 4), x, y + 4.4, 8, { bold, color, align });
        });
      const head = () => {
        page.push({ kind: "rect", x: M, y, w: inner, h: 6.5, fill: "fill" });
        row(
          block.columns.map((c) => c.label),
          true,
          "muted",
        );
        y += 6.5;
      };
      room((block.title ? 8 : 0) + 20);
      if (block.title) heading(block.title);
      head();
      if (block.rows.length === 0) {
        text(block.empty ?? "Tidak ada data.", M + 2, y + 5, 8, { color: "muted" });
        y += 8;
      }
      for (const cells of block.rows) {
        if (y + 6.5 > bottom) {
          startPage(false);
          head();
        }
        row(cells, false, "text");
        y += 6.5;
        rule(y);
      }
      if (block.foot) {
        if (y + 6.5 > bottom) startPage(false);
        row(block.foot, true, "text");
        y += 6.5;
      }
      y += 7;
    } else if (block.type === "text") {
      room(14);
      if (block.title) heading(block.title);
      for (const paragraph of block.lines) {
        for (const line of wrap(paragraph, 8.5, inner)) {
          room(5);
          text(line, M, y + 3, 8.5);
          y += 4.6;
        }
      }
      y += 5;
    } else {
      room(34);
      const half = inner / 2;
      const base = Math.max(y + 24, Math.min(bottom - 6, y + 34));
      text(block.left, M, base - 18, 7.5, { color: "muted" });
      text(block.right, M + half + 10, base - 18, 7.5, { color: "muted" });
      rule(base, "text", M, M + half - 20);
      rule(base, "text", M + half + 10, width - M);
      text(block.name, M, base + 4, 8, { bold: true });
      text("Nama dan tanda tangan", M + half + 10, base + 4, 8, { color: "muted" });
      y = base + 10;
    }
  }

  pages.forEach((shapes, index) => {
    page = shapes;
    rule(height - 13);
    text(
      meta.sample
        ? "Data contoh dari PIMIS, bukan catatan rumah sakit."
        : "Dibuat dari catatan di PIMIS.",
      M,
      height - 8.5,
      7,
      { color: "muted" },
    );
    text(`Halaman ${index + 1} dari ${pages.length}`, width - M, height - 8.5, 7, {
      color: "muted",
      align: "right",
    });
  });
  return pages;
}

/** Ukuran huruf titik ke milimeter. */
export const toMm = (points: number) => points * PT;
