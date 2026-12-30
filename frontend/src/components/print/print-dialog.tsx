import { useQuery } from "@tanstack/react-query";
import { Download, Printer } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { track } from "@/analytics";
import { isMockApi } from "@/api/client";
import { meQuery } from "@/api/queries";
import { formatDateTime, now } from "@/domain/dates";
import { roleLabel } from "@/domain/roles";
import { Button } from "@/components/ui/button";
import { CheckField } from "@/components/ui/choice";
import { Field, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/overlay";
import type { Paper, PrintBlock, PrintDoc } from "./layout";
import { buildPages, downloadPdf, PageSvg } from "./render";

export interface PrintSection {
  label: string;
  blocks: PrintBlock[];
}

export interface PrintContent extends Omit<PrintDoc, "blocks"> {
  /** Judul dialog, misalnya "Cetak laporan ringkasan". */
  heading: string;
  sections: PrintSection[];
  /** Tanda tangan di akhir dokumen. */
  signature?: string;
}

/** Pratinjau di kanan sama persis dengan yang keluar di kertas dan PDF. */
export function PrintDialog({
  open,
  onOpenChange,
  content,
  controls,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  content: PrintContent;
  /** Pilihan tambahan di kiri, misalnya periode. */
  controls?: ReactNode;
}) {
  const { data: me } = useQuery(meQuery());
  const [paper, setPaper] = useState<Paper>("tegak");
  const [hidden, setHidden] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [printedAt] = useState(() => formatDateTime(now()));

  const pages = useMemo(() => {
    if (!open || !me) return [];
    const blocks = content.sections
      .filter((section) => !hidden.includes(section.label))
      .flatMap((section) => section.blocks);
    if (content.signature) {
      blocks.push({
        type: "signatures",
        left: "Disiapkan oleh",
        name: me.name,
        right: content.signature,
      });
    }
    return buildPages(
      { ...content, blocks },
      { printedAt, printedBy: `${me.name}, ${roleLabel[me.role]}`, sample: isMockApi },
      paper,
    );
  }, [open, me, content, hidden, paper, printedAt]);

  const label = (index: number) => `${content.title}, halaman ${index + 1} dari ${pages.length}`;

  return (
    <>
      <Modal
        open={open}
        onOpenChange={onOpenChange}
        title={content.heading}
        description="Isinya sama dengan yang kamu lihat di layar."
        className="max-w-[920px]"
        footer={
          <>
            <Button
              icon={<Download />}
              busy={busy}
              disabled={pages.length === 0}
              onClick={async () => {
                setBusy(true);
                setError("");
                try {
                  await downloadPdf(pages, paper, content.fileName);
                  track("laporan dicetak");
                } catch {
                  setError("PDF belum bisa dibuat. Coba lagi, atau pakai tombol Cetak.");
                } finally {
                  setBusy(false);
                }
              }}
            >
              Unduh PDF
            </Button>
            <Button
              variant="accent"
              icon={<Printer />}
              disabled={pages.length === 0}
              onClick={() => {
                track("laporan dicetak");
                window.print();
              }}
            >
              Cetak
            </Button>
          </>
        }
      >
        <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.65fr)]">
          <div className="grid content-start gap-4">
            {controls}
            <Field label="Ukuran kertas">
              <Select value={paper} onChange={(event) => setPaper(event.target.value as Paper)}>
                <option value="tegak">A4 tegak</option>
                <option value="mendatar">A4 mendatar</option>
              </Select>
            </Field>
            {content.sections.length > 1 ? (
              <fieldset>
                <legend className="type-label mb-1.5 font-semibold">Isi dokumen</legend>
                {content.sections.map((section) => {
                  const shown = !hidden.includes(section.label);
                  const last = shown && hidden.length === content.sections.length - 1;
                  return (
                    <CheckField
                      key={section.label}
                      label={section.label}
                      checked={shown}
                      className="min-h-9 max-md:min-h-11"
                      onChange={(checked) => {
                        if (last) return;
                        setHidden(
                          checked
                            ? hidden.filter((name) => name !== section.label)
                            : [...hidden, section.label],
                        );
                      }}
                    />
                  );
                })}
              </fieldset>
            ) : null}
            {error ? (
              <p role="alert" className="type-small text-fg-danger">
                {error}
              </p>
            ) : null}
          </div>
          <div
            tabIndex={0}
            role="region"
            aria-label="Pratinjau dokumen"
            className="grid max-h-[620px] gap-4 overflow-y-auto rounded-md bg-subtle p-5 max-md:p-3"
          >
            {pages.map((shapes, index) => (
              <PageSvg
                key={index}
                shapes={shapes}
                paper={paper}
                label={label(index)}
                className="w-full shadow-popover"
              />
            ))}
          </div>
        </div>
      </Modal>
      {open && pages.length > 0
        ? createPortal(
            <div id="print-root">
              <style>{`@page { size: A4 ${paper === "tegak" ? "portrait" : "landscape"}; margin: 0; }`}</style>
              {pages.map((shapes, index) => (
                <PageSvg
                  key={index}
                  shapes={shapes}
                  paper={paper}
                  label={label(index)}
                  className="block h-screen w-screen break-after-page last:break-after-auto"
                />
              ))}
            </div>,
            document.body,
          )
        : null}
    </>
  );
}

/** Tombol lime dan dialognya jadi satu, karena selalu dipakai berpasangan. */
export function PrintButton({
  content,
  label = "Cetak PDF",
  controls,
  disabled,
  size,
}: {
  content: PrintContent;
  label?: string;
  controls?: ReactNode;
  disabled?: boolean;
  size?: "s" | "m";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="accent"
        size={size}
        icon={<Printer />}
        disabled={disabled}
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <PrintDialog open={open} onOpenChange={setOpen} content={content} controls={controls} />
    </>
  );
}
