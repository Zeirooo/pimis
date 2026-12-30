import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { CircleCheck, Download, FileSpreadsheet } from "lucide-react";
import { useRef, useState } from "react";
import { useAction } from "@/api/actions";
import { medicinesQuery } from "@/api/queries";
import { Button, ButtonLink } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import {
  Banner,
  Card,
  cardBody,
  CardHead,
  FormActions,
  LoadError,
  PageHead,
  PageSkeleton,
  Stack,
} from "@/components/ui/layout";
import { useLeaveGuard } from "@/components/ui/leave-guard";
import { notifyDone } from "@/components/ui/toast";
import {
  checkImport,
  importColumns,
  importKeys,
  importSample,
  readImport,
  toImportRow,
  type ImportKey,
  type ImportLine,
  type ImportProblem,
} from "@/features/medicine/import";
import { downloadCsv } from "@/lib/csv";
import { cn } from "@/lib/cn";

export const Route = createFileRoute("/_app/inventori/unggah")({
  staticData: { detail: true },
  head: () => ({ meta: [{ title: "Unggah daftar obat, PIMIS" }] }),
  component: ImportPage,
});

/** Isian mana yang ditampilkan untuk setiap baris bermasalah. */
const keysOf = (problems: Map<number, ImportProblem>) =>
  new Map([...problems].map(([line, problem]) => [line, problem.key]));

const MAX_BYTES = 5 * 1024 * 1024;

function ImportPage() {
  const navigate = useNavigate();
  const { data: existing, error, refetch } = useQuery(medicinesQuery(true));
  const save = useAction("importMedicines");
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ name: string; lines: ImportLine[] } | null>(null);
  // Baris yang sedang diperbaiki tetap tampil setelah benar, supaya isiannya tidak hilang saat diketik.
  const [shown, setShown] = useState<Map<number, ImportKey>>(new Map());
  const [problem, setProblem] = useState("");
  const [over, setOver] = useState(false);
  const guard = useLeaveGuard(Boolean(file));

  if (error) return <LoadError error={error} onRetry={refetch} />;
  if (!existing) return <PageSkeleton rows={3} />;

  const read = async (picked: File | undefined) => {
    if (!picked) return;
    setProblem("");
    save.reset();
    if (!/\.csv$/i.test(picked.name)) return setProblem("Pilih file yang berakhiran .csv.");
    if (picked.size > MAX_BYTES)
      return setProblem("File ini lebih dari 5 MB. Bagi menjadi beberapa file.");
    const lines = readImport(await picked.text());
    if (!lines.length) return setProblem("File ini kosong.");
    setFile({ name: picked.name, lines });
    setShown(keysOf(checkImport(lines, existing)));
  };

  const picker = (
    <input
      ref={input}
      type="file"
      accept=".csv,text/csv"
      aria-label="File CSV"
      className="sr-only"
      tabIndex={-1}
      onChange={(event) => {
        void read(event.target.files?.[0]);
        event.target.value = "";
      }}
    />
  );
  const alert = problem ? (
    <div role="alert">
      <Banner tone="danger" title="File belum bisa dipakai">
        {problem}
      </Banner>
    </div>
  ) : null;

  if (!file) {
    return (
      <>
        <PageHead
          title="Unggah daftar obat"
          subtitle="Satu baris untuk satu obat."
          back={{ to: "/inventori" }}
          barTitle="Unggah daftar obat"
        />
        <Stack className="max-w-[760px]">
          {alert}
          {picker}
          <div
            onDragOver={(event) => {
              event.preventDefault();
              setOver(true);
            }}
            onDragLeave={() => setOver(false)}
            onDrop={(event) => {
              event.preventDefault();
              setOver(false);
              void read(event.dataTransfer.files[0]);
            }}
            className={cn(
              "flex flex-col items-center rounded-lg border border-dashed border-line-input bg-surface px-6 py-12 text-center",
              over && "border-focus bg-brand-soft",
            )}
          >
            <FileSpreadsheet className="mb-3 size-8 text-link" aria-hidden />
            <h2 className="type-h3">Pilih file CSV dari perangkatmu</h2>
            <p className="type-small mt-1 max-w-[46ch] text-muted">
              Paling besar 5 MB. PIMIS memeriksa isinya sebelum disimpan.
            </p>
            <Button variant="primary" className="mt-5" onClick={() => input.current?.click()}>
              Pilih file
            </Button>
          </div>
          <Card>
            <CardHead
              title="Urutan kolom"
              end={
                <Button
                  size="s"
                  icon={<Download />}
                  onClick={() => downloadCsv("contoh-daftar-obat", importSample)}
                >
                  Unduh contoh CSV
                </Button>
              }
            />
            <div className={cardBody}>
              <ol className="type-small list-inside list-decimal columns-2 gap-8 max-md:columns-1">
                {importColumns.map((name) => (
                  <li key={name} className="py-1">
                    {name}
                  </li>
                ))}
              </ol>
              <p className="type-label mt-3 text-muted">
                File ini tidak memuat batch. Stoknya dicatat sebagai batch STOK-AWAL dengan
                kedaluwarsa sementara satu tahun lagi, jadi cocokkan dengan kemasan di rak.
              </p>
            </div>
          </Card>
        </Stack>
      </>
    );
  }

  const problems = checkImport(file.lines, existing);
  const good = file.lines.filter((row) => !problems.has(row.line));
  const rows = file.lines.filter((row) => shown.has(row.line));
  const change = (line: number, key: ImportKey, value: string) =>
    setFile({
      ...file,
      lines: file.lines.map((row) => (row.line === line ? { ...row, [key]: value } : row)),
    });

  const submit = () =>
    save.mutate(good.map(toImportRow), {
      onSuccess: ({ added }) => {
        notifyDone(`${added} obat tersimpan`);
        const left = file.lines.filter((row) => problems.has(row.line));
        if (left.length) {
          setFile({ ...file, lines: left });
          setShown(keysOf(problems));
        } else {
          guard.allow();
          void navigate({ to: "/inventori" });
        }
      },
    });

  return (
    <>
      <PageHead
        title="Periksa daftar obat"
        subtitle={`${file.name}, ${file.lines.length} baris.`}
        back={{ to: "/inventori" }}
        barTitle="Unggah daftar obat"
      />
      <Stack className="max-w-[900px]">
        {alert}
        {save.error ? (
          <div role="alert">
            <Banner tone="danger" title="Daftar belum tersimpan">
              {save.error.message}
            </Banner>
          </div>
        ) : null}
        {problems.size ? (
          <Banner tone="warning" title={`${problems.size} baris perlu diperbaiki`}>
            {good.length
              ? `Perbaiki di sini, atau simpan ${good.length} obat yang sudah benar dulu.`
              : "Perbaiki di sini supaya bisa disimpan."}
          </Banner>
        ) : (
          <Banner tone="success" icon={<CircleCheck />} title="Semua baris siap disimpan">
            {good.length} obat akan masuk ke inventori.
          </Banner>
        )}
        {rows.length ? (
          <Card>
            <CardHead title="Perlu diperbaiki" />
            <ul className="divide-y divide-line px-5 pt-1 pb-2 max-md:px-4">
              {rows.map((row) => {
                const issue = problems.get(row.line);
                const key = issue?.key ?? shown.get(row.line)!;
                const label = importColumns[importKeys.indexOf(key)];
                return (
                  <li
                    key={row.line}
                    className="grid items-start gap-3 py-4 md:grid-cols-[72px_minmax(0,1fr)_minmax(0,220px)]"
                  >
                    <span className="type-small text-muted md:pt-2.5">Baris {row.line}</span>
                    <span className="min-w-0">
                      <span className="type-small block font-semibold">
                        {row.name || "Tanpa nama"}
                      </span>
                      <span
                        className={cn(
                          "type-label block",
                          issue ? "text-fg-danger" : "text-fg-success",
                        )}
                      >
                        {issue ? issue.message : "Sudah benar"}
                      </span>
                    </span>
                    <Input
                      aria-label={`${label}, baris ${row.line}`}
                      aria-invalid={issue ? true : undefined}
                      value={row[key]}
                      placeholder={label}
                      onChange={(event) => change(row.line, key, event.target.value)}
                    />
                  </li>
                );
              })}
            </ul>
          </Card>
        ) : null}
        <FormActions>
          <Button variant="primary" busy={save.isPending} disabled={!good.length} onClick={submit}>
            Simpan {good.length} obat
          </Button>
          <Button onClick={() => input.current?.click()}>Ganti file</Button>
          <ButtonLink to="/inventori" variant="quiet">
            Batal
          </ButtonLink>
        </FormActions>
        {picker}
      </Stack>
      {guard.dialog}
    </>
  );
}
