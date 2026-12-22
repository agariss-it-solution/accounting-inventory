"use client";
import CustomSelect from "@/components/ui/CustomSelect";
import { useEffect, useMemo, useState } from "react";
import {
  TRANSFER_FIELDS,
  TRANSFER_RESOURCES,
  normalizeHeader,
  type TransferResource,
} from "@/lib/dataTransfer";
import { parseDelimited, parseXml, parseXlsx, type TabularData } from "@/lib/fileImport";
import { useToast } from "@/components/ui/ToastProvider";

type Business = { id: string; name: string; firms?: { id: string; name: string }[] };
const titleField = "__record_title";
const firmField = "__firm";
const statusField = "__record_status";
const createdAtField = "__record_created_at";

function numericKey(key: string) {
  return /^(openingBalance|salePrice|purchasePrice|stock|taxRate|total|paid|amount|qty|quantity|price|discount|rate|balance)$/i.test(
    key,
  );
}

export default function ImportDataPage() {
  const { show: toast } = useToast();
  const [business, setBusiness] = useState<Business | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [resource, setResource] = useState<TransferResource>("parties");
  const [data, setData] = useState<TabularData | null>(null);
  const [sheets, setSheets] = useState<{ name: string; data: TabularData }[]>([]);
  const [sheetName, setSheetName] = useState("");
  const [mapping, setMapping] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"archive" | "rows">("archive");
  const [archive, setArchive] = useState<Record<string, unknown> | null>(null);
  const [result, setResult] = useState<{ imported: number; skipped: number } | null>(null);
  const [googleContactsImport, setGoogleContactsImport] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requestedResource = params.get("resource") as TransferResource | null;
    if (requestedResource && TRANSFER_RESOURCES.includes(requestedResource))
      setResource(requestedResource);
    setGoogleContactsImport(params.get("source") === "google-contacts");
    fetch("/api/v1/businesses")
      .then((response) => response.json())
      .then((json) => setBusiness(json.data?.[0] || null))
      .catch(() => setError("Could not load your business."));
  }, []);

  const fields = TRANSFER_FIELDS[resource];
  const selectable = useMemo(
    () => [
      { key: titleField, label: "Record title" },
      { key: firmField, label: "Firm" },
      { key: statusField, label: "Record status" },
      { key: createdAtField, label: "Created date" },
      ...fields,
      ...(data?.headers
        .filter((header) => !fields.some((field) => field.key === header))
        .map((header) => ({ key: header, label: `Keep as “${header}”` })) || []),
    ],
    [fields, data?.headers],
  );

  function autoMapping(headers: string[], target: TransferResource) {
    const options = [
      ...TRANSFER_FIELDS[target],
      { key: titleField, label: "Record title", aliases: ["record name", "title", "reference"] },
      { key: firmField, label: "Firm", aliases: ["firm", "company", "business"] },
      { key: statusField, label: "Record status", aliases: ["status"] },
      { key: createdAtField, label: "Created date", aliases: ["created", "created date"] },
    ];
    const next: Record<string, string> = {};
    for (const header of headers) {
      const normalized = normalizeHeader(header);
      const googleContactField =
        target === "parties"
          ? /^phone\d*value$/.test(normalized)
            ? "phone"
            : /^email\d*value$/.test(normalized)
              ? "email"
              : /^address\d*(formatted|street|value)?$/.test(normalized)
                ? "address"
                : ""
          : "";
      const matched =
        options.find((field) => field.key === googleContactField) ||
        options.find((field) =>
          [field.key, field.label, ...(field.aliases || [])].some(
            (candidate) => normalizeHeader(candidate) === normalized,
          ),
        );
      if (matched) next[header] = matched.key;
    }
    return next;
  }

  async function chooseFile(nextFile?: File) {
    if (!nextFile) return;
    setFile(nextFile);
    setData(null);
    setSheets([]);
    setSheetName("");
    setArchive(null);
    setResult(null);
    setError("");
    try {
      const extension = nextFile.name.split(".").pop()?.toLocaleLowerCase() || "";
      if (["xlsx", "xlsm", "xltx", "xltm"].includes(extension)) {
        const workbook = await parseXlsx(await nextFile.arrayBuffer());
        setMode("rows");
        setSheets(workbook.sheets);
        setSheetName(workbook.sheets[0].name);
        setData(workbook.sheets[0].data);
        setMapping(autoMapping(workbook.sheets[0].data.headers, resource));
        return;
      }
      const content = (await nextFile.text()).replace(/^\uFEFF/, "");
      if (
        content.includes("\u0000") ||
        (content.length > 100 && (content.match(/\uFFFD/g)?.length || 0) > content.length / 100)
      )
        throw new Error(
          "This is a binary or protected backup format that can't be read as a table. Export it from that software as Excel (.xlsx), CSV, XML or JSON, then import the export here.",
        );
      if (
        extension === "json" ||
        content.trimStart().startsWith("{") ||
        content.trimStart().startsWith("[")
      ) {
        const parsed = JSON.parse(content) as Record<string, unknown>;
        if (
          parsed.format === "vyaparflow-data" &&
          parsed.version === 1 &&
          Array.isArray(parsed.records)
        ) {
          setMode("archive");
          setArchive(parsed);
          return;
        }
        const rows = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed.data)
            ? parsed.data
            : Array.isArray(parsed.records)
              ? parsed.records
              : null;
        if (
          !rows ||
          !rows.length ||
          !rows.every((entry) => entry && typeof entry === "object" && !Array.isArray(entry))
        )
          throw new Error(
          "This JSON isn't an Agariss Bill Desk archive or a list of records. Try exporting CSV/JSON from the other software.",
          );
        const headers = [...new Set(rows.flatMap((entry) => Object.keys(entry as object)))];
        setMode("rows");
        setData({ headers, rows: rows as Record<string, unknown>[] });
        setMapping(autoMapping(headers, resource));
        return;
      }
      const parsed =
        extension === "xml" || content.trimStart().startsWith("<")
          ? parseXml(content)
          : parseDelimited(
              content,
              ["tsv", "tab"].includes(extension)
                ? "\t"
                : extension === "txt"
                  ? ["\t", ";", "|"].sort(
                      (a, b) =>
                        content.split("\n")[0].split(a).length -
                        content.split("\n")[0].split(b).length,
                    )[0] || ","
                  : ",",
            );
      setMode("rows");
      setData(parsed);
      setMapping(autoMapping(parsed.headers, resource));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this file.");
    }
  }

  function changeResource(next: TransferResource) {
    setResource(next);
    if (data) setMapping(autoMapping(data.headers, next));
  }

  function changeSheet(name: string) {
    const next = sheets.find((sheet) => sheet.name === name);
    if (!next) return;
    setSheetName(name);
    setData(next.data);
    setMapping(autoMapping(next.data.headers, resource));
    setResult(null);
  }

  const preparedRecords = useMemo(() => {
    if (!data) return [];
    return data.rows.map((row) => {
      const payload: Record<string, unknown> = {};
      let title = "";
      let firmName = "";
      let status = "ACTIVE";
      let createdAt = "";
      for (const header of data.headers) {
        const raw = row[header];
        payload[header] = raw;
        const target = mapping[header];
        if (target === titleField) {
          title = String(raw ?? "").trim();
          continue;
        }
        if (target === firmField) {
          firmName = String(raw ?? "").trim();
          continue;
        }
        if (target === statusField) {
          status =
            String(raw ?? "")
              .trim()
              .toUpperCase() === "ARCHIVED"
              ? "ARCHIVED"
              : "ACTIVE";
          continue;
        }
        if (target === createdAtField) {
          createdAt = String(raw ?? "").trim();
          continue;
        }
        if (target) {
          const key = target;
          let value = raw;
          if (typeof value === "string" && key === "items") {
            try {
              value = JSON.parse(value);
            } catch {
              /* retain source value verbatim */
            }
          } else if (typeof value === "string" && numericKey(key) && value.trim()) {
            const number = Number(value.replace(/[₹,\s]/g, ""));
            if (Number.isFinite(number)) value = number;
          }
          payload[key] = value;
          if (resource === "parties" && key === "address") payload.billingAddress = value;
          // Keep the source heading and value too when the column was renamed by the mapping.
          if (header !== key && !(header in payload)) payload[header] = raw;
        } else {
          // Unmapped fields remain under their original source heading.
        }
      }
      const nameKey = fields.find((field) => field.key === "name")?.key;
      title ||= String(
        payload[nameKey || ""] ||
          payload.invoiceNo ||
          payload.expenseNo ||
          payload.orderNo ||
          payload.receiptNo ||
          payload.paymentNo ||
          "",
      ).trim();
      return { resource, title, firmName, status, createdAt, payload };
    });
  }, [data, mapping, resource, selectable, fields]);
  const validRecords = useMemo(
    () => preparedRecords.filter((record) => record.title.trim()),
    [preparedRecords],
  );

  async function importFile() {
    if (!business) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      let response: Response;
      if (mode === "archive" && archive) {
        response = await fetch("/api/v1/data-transfer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...archive, businessId: business.id }),
        });
      } else {
        if (!preparedRecords.length) throw new Error("No records to import.");
        const records = validRecords.map((record) => {
          const firm = business.firms?.find(
            (entry) => entry.name.toLocaleLowerCase() === record.firmName.toLocaleLowerCase(),
          );
          const { firmName, ...rest } = record;
          return { ...rest, ...(firm ? { firmId: firm.id } : {}) };
        });
        response = await fetch("/api/v1/data-transfer", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ businessId: business.id, records }),
        });
      }
      const json = await response.json();
      if (!response.ok) throw new Error(json.error || "Import failed.");
      const counts = json.data as { imported: number; skipped: number };
      setResult(counts);
      toast(
        `Imported ${counts.imported} records${counts.skipped ? `; skipped ${counts.skipped} duplicates` : ""}.`,
        "success",
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Import failed.");
    } finally {
      setBusy(false);
    }
  }

  const importCount =
    mode === "archive"
      ? (archive?.records as unknown[] | undefined)?.length || 0
      : validRecords.length;
  return (
    <div className="mx-auto h-full min-h-0 w-full max-w-[1500px] overflow-y-auto p-5 text-[#202b38]">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[#dce5ef] pb-5">
        <div>
          <div className="mb-2 text-[11px] font-bold tracking-[0.12em] text-[#6285a8]">
            WORKSPACE / UTILITIES
          </div>
          <h1 className="m-0 text-2xl font-semibold">
            {googleContactsImport ? "Import Google Contacts" : "Import Data"}
          </h1>
          <p className="mb-0 mt-2 text-sm text-[#6285a8]">
            {googleContactsImport
              ? "Export your contacts from Google Contacts as a CSV file, then review the field mapping before importing them as parties."
              : "Import accounting data with a preview and source-to-target field mapping."}
          </p>
        </div>
        <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
          {business?.name || "Loading business…"}
        </span>
      </div>

      <div className="grid gap-5">
        <section className="rounded-xl border border-[#dce2ea] bg-white p-5 shadow-sm">
          <h2 className="m-0 text-lg font-semibold">Import a file</h2>
          <p className="mt-1 text-sm text-[#6285a8]">
            Import Excel, CSV, TSV, text, XML or JSON exports. The source columns stay attached to
            imported records.
          </p>
          <label className="mt-4 flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-[#c8d6e6] bg-[#f8fbff] px-5 text-center hover:border-blue-400">
            <span className="text-2xl text-blue-600">↑</span>
            <b className="mt-2 text-sm">{file?.name || "Choose a data file"}</b>
            <span className="mt-1 text-xs text-[#6285a8]">
              No fixed app file-size limit · Excel, CSV, TSV, XML, JSON and text files
            </span>
            <input
              type="file"
              accept="*/*"
              className="sr-only"
              onChange={(event) => void chooseFile(event.target.files?.[0])}
            />
          </label>
          {sheets.length > 1 && (
            <label className="mt-4 block max-w-sm text-sm font-medium">
              Worksheet in this workbook
              <CustomSelect
                value={sheetName}
                onChange={(event) => changeSheet(event.target.value)}
                className="mt-1 block h-10 w-full rounded-md border border-[#dce2ea] bg-white px-3 text-sm"
              >
                {sheets.map((sheet) => (
                  <option key={sheet.name} value={sheet.name}>
                    {sheet.name}
                  </option>
                ))}
              </CustomSelect>
              <span className="mt-1 block text-xs font-normal text-[#6285a8]">
                Import each worksheet separately so different tables are not mixed.
              </span>
            </label>
          )}
          {mode === "rows" && data && (
            <>
              {preparedRecords.length > validRecords.length && (
                <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  {preparedRecords.length - validRecords.length} rows have no record name/reference.
                  Map the right column to Record title or a name field; unnamed rows will be left
                  out.
                </div>
              )}
              <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(180px,1fr)_minmax(180px,1fr)]">
                <label className="text-sm font-medium">
                  Import this data as
                  <CustomSelect
                    value={resource}
                    onChange={(event) => changeResource(event.target.value as TransferResource)}
                    className="mt-1 block h-10 w-full rounded-md border border-[#dce2ea] bg-white px-3 text-sm"
                  >
                    {TRANSFER_RESOURCES.map((entry) => (
                      <option value={entry} key={entry}>
                        {entry
                          .replace(/-/g, " ")
                          .replace(/\b\w/g, (letter) => letter.toUpperCase())}
                      </option>
                    ))}
                  </CustomSelect>
                </label>
                <div className="rounded-md bg-blue-50 px-3 py-2 text-xs leading-5 text-blue-900">
                  {preparedRecords.length} rows found, {validRecords.length} ready. Original columns
                  are kept. Map invoice item details as JSON to preserve line items.
                </div>
              </div>
              <div className="mt-5 overflow-x-auto rounded-md border border-[#e3eaf2]">
                <table className="w-full min-w-[620px] text-left text-sm">
                  <thead className="bg-[#f7f9fc] text-xs text-[#6285a8]">
                    <tr>
                      <th className="px-3 py-2">Source column</th>
                      <th className="px-3 py-2">Import into</th>
                      <th className="px-3 py-2">Sample value</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.headers.map((header) => (
                      <tr key={header} className="border-t border-[#e7edf4]">
                        <td className="max-w-48 truncate px-3 py-2 font-medium" title={header}>
                          {header}
                        </td>
                        <td className="px-3 py-2">
                          <CustomSelect
                            value={mapping[header] || ""}
                            onChange={(event) =>
                              setMapping((current) => ({
                                ...current,
                                [header]: event.target.value,
                              }))
                            }
                            className="h-9 w-full rounded border border-[#dce2ea] bg-white px-2 text-xs"
                          >
                            <option value="">Keep original field</option>
                            {selectable.map((field) => (
                              <option value={field.key} key={field.key}>
                                {field.label}
                              </option>
                            ))}
                          </CustomSelect>
                        </td>
                        <td
                          className="max-w-56 truncate px-3 py-2 text-xs text-[#6285a8]"
                          title={String(data.rows[0]?.[header] ?? "")}
                        >
                          {String(data.rows[0]?.[header] ?? "—")}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 overflow-x-auto rounded-md border border-[#e3eaf2]">
                <table className="w-full min-w-[620px] text-left text-xs">
                  <thead className="bg-[#f7f9fc] text-[#6285a8]">
                    <tr>
                      {data.headers.slice(0, 6).map((header) => (
                        <th className="px-3 py-2" key={header}>
                          {header}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.rows.slice(0, 3).map((row, index) => (
                      <tr className="border-t border-[#e7edf4]" key={index}>
                        {data.headers.slice(0, 6).map((header) => (
                          <td className="max-w-40 truncate px-3 py-2" key={header}>
                            {typeof row[header] === "object"
                              ? JSON.stringify(row[header])
                              : String(row[header] ?? "")}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
          {mode === "archive" && archive && (
            <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
              <b>Complete Agariss Bill Desk archive ready</b>
              <p className="mb-0 mt-1">
                {importCount.toLocaleString()} records and{" "}
                {(archive.firms as unknown[] | undefined)?.length || 0} firms detected. Original
                record fields, statuses and dates are retained. Existing identical records will be
                skipped.
              </p>
            </div>
          )}
          {error && (
            <div
              role="alert"
              className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
            >
              {error}
            </div>
          )}
          {result && (
            <div
              role="status"
              className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
            >
              Import finished: {result.imported} imported, {result.skipped} duplicate records
              skipped.
            </div>
          )}
          <div className="mt-5 flex justify-end">
            <button
              disabled={!importCount || !business || busy}
              onClick={() => void importFile()}
              className="rounded-md bg-[#47698c] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#0667c9] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy
                ? "Importing…"
                : `Import ${importCount ? importCount.toLocaleString() : "data"}`}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
