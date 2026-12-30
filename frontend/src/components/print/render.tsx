import logoUrl from "@/assets/logo.png";
import {
  ink,
  layoutDocument,
  paperSize,
  toMm,
  type Measure,
  type Paper,
  type PrintDoc,
  type PrintMeta,
  type Shape,
} from "./layout";

/** Helvetica dan Arial punya lebar huruf yang sama, jadi pratinjau dan PDF tetap cocok. */
const family = "Helvetica, Arial, sans-serif";

let canvas: CanvasRenderingContext2D | null = null;
const measure: Measure = (text, size, bold) => {
  canvas ??= document.createElement("canvas").getContext("2d");
  if (!canvas) return text.length * toMm(size) * 0.5;
  canvas.font = `${bold ? "bold " : ""}100px ${family}`;
  return (canvas.measureText(text).width / 100) * toMm(size);
};

export const buildPages = (doc: PrintDoc, meta: PrintMeta, paper: Paper) =>
  layoutDocument(doc, meta, paper, measure);

export function PageSvg({
  shapes,
  paper,
  label,
  className,
}: {
  shapes: Shape[];
  paper: Paper;
  label: string;
  className?: string;
}) {
  const { width, height } = paperSize(paper);
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      role="img"
      aria-label={label}
      className={className}
      style={{ background: "#ffffff" }}
    >
      {shapes.map((shape, i) => {
        if (shape.kind === "text") {
          const anchor = { left: "start", right: "end", center: "middle" } as const;
          return (
            <text
              key={i}
              x={shape.x}
              y={shape.y}
              fontFamily={family}
              fontSize={toMm(shape.size)}
              fontWeight={shape.bold ? 700 : 400}
              fill={ink[shape.color]}
              textAnchor={anchor[shape.align]}
            >
              {shape.text}
            </text>
          );
        }
        if (shape.kind === "rect") {
          return (
            <rect
              key={i}
              x={shape.x}
              y={shape.y}
              width={shape.w}
              height={shape.h}
              fill={shape.fill ? ink[shape.fill] : "none"}
              stroke={shape.dashed ? ink.sage : undefined}
              strokeWidth={0.2}
              strokeDasharray={shape.dashed ? "0.8 0.6" : undefined}
            />
          );
        }
        if (shape.kind === "line") {
          const { x1, y1, x2, y2 } = shape;
          return (
            <line key={i} {...{ x1, y1, x2, y2 }} stroke={ink[shape.color]} strokeWidth={0.2} />
          );
        }
        return (
          <image
            key={i}
            href={logoUrl}
            x={shape.x}
            y={shape.y}
            width={shape.size}
            height={shape.size}
          />
        );
      })}
    </svg>
  );
}

async function logoData(): Promise<Uint8Array> {
  const response = await fetch(logoUrl);
  return new Uint8Array(await response.arrayBuffer());
}

export async function downloadPdf(pages: Shape[][], paper: Paper, fileName: string) {
  const [{ jsPDF }, logo] = await Promise.all([import("jspdf"), logoData()]);
  const orientation = paper === "tegak" ? "portrait" : "landscape";
  const pdf = new jsPDF({ unit: "mm", format: "a4", orientation });
  pdf.setLineWidth(0.2);
  pages.forEach((shapes, index) => {
    if (index) pdf.addPage("a4", orientation);
    for (const shape of shapes) {
      if (shape.kind === "text") {
        pdf.setFont("helvetica", shape.bold ? "bold" : "normal");
        pdf.setFontSize(shape.size);
        pdf.setTextColor(ink[shape.color]);
        pdf.text(shape.text, shape.x, shape.y, { align: shape.align });
      } else if (shape.kind === "rect") {
        if (shape.fill) pdf.setFillColor(ink[shape.fill]);
        pdf.setDrawColor(ink.sage);
        if (shape.dashed) pdf.setLineDashPattern([0.8, 0.6], 0);
        pdf.rect(shape.x, shape.y, shape.w, shape.h, shape.dashed ? "FD" : "F");
        if (shape.dashed) pdf.setLineDashPattern([], 0);
      } else if (shape.kind === "line") {
        pdf.setDrawColor(ink[shape.color]);
        pdf.line(shape.x1, shape.y1, shape.x2, shape.y2);
      } else {
        pdf.addImage(logo, "PNG", shape.x, shape.y, shape.size, shape.size);
      }
    }
  });
  pdf.setProperties({ title: fileName, creator: "PIMIS" });
  pdf.save(`${fileName}.pdf`);
}
