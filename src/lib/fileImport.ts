export type TabularData = { headers: string[]; rows: Record<string, unknown>[] };
export type SpreadsheetData = { sheets: { name: string; data: TabularData }[] };

export function parseDelimited(text: string, delimiter = ","): TabularData {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quoted) {
      if (char === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (char === '"') quoted = false;
      else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === delimiter) {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else cell += char;
  }
  if (quoted) throw new Error("The file has an unclosed quotation mark.");
  if (cell.length || row.length) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  const headers = (rows.shift() || []).map(
    (header, index) => header.trim() || `Column ${index + 1}`,
  );
  if (!headers.length) throw new Error("The selected file has no column headers.");
  return {
    headers,
    rows: rows
      .filter((values) => values.some((value) => value.trim()))
      .map((values) =>
        Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])),
      ),
  };
}

function localName(element: Element) {
  return element.localName || element.tagName.split(":").pop() || element.tagName;
}
function xmlValue(element: Element): unknown {
  const children = [...element.children];
  const attributes = Object.fromEntries(
    [...element.attributes].map((attribute) => [`@${attribute.name}`, attribute.value]),
  );
  if (!children.length) return element.textContent?.trim() || "";
  const result: Record<string, unknown> = { ...attributes };
  for (const child of children) {
    const name = localName(child),
      value = xmlValue(child);
    if (name in result)
      result[name] = Array.isArray(result[name])
        ? [...(result[name] as unknown[]), value]
        : [result[name], value];
    else result[name] = value;
  }
  return result;
}
export function parseXml(text: string): TabularData {
  const document = new DOMParser().parseFromString(text, "application/xml");
  if (document.querySelector("parsererror"))
    throw new Error("This XML file is invalid or incomplete.");
  const root = document.documentElement;
  const candidates: { siblings: Element[]; score: number }[] = [];
  const walk = (node: Element) => {
    const children = [...node.children];
    const counts = new Map<string, Element[]>();
    for (const child of children) {
      const key = localName(child);
      counts.set(key, [...(counts.get(key) || []), child]);
    }
    for (const siblings of counts.values())
      if (siblings.length > 1) {
        const averageChildren =
          siblings.reduce((total, element) => total + element.children.length, 0) / siblings.length;
        candidates.push({ siblings, score: siblings.length * (1 + averageChildren) });
      }
    children.forEach(walk);
  };
  walk(root);
  const group = candidates.length
    ? candidates.sort((a, b) => b.score - a.score)[0].siblings
    : [...root.children];
  if (!group.length) throw new Error("No records were found in the XML file.");
  const objects = group.map((element) => {
    const value = xmlValue(element);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : { [localName(element)]: value };
  });
  const headers = [...new Set(objects.flatMap((object) => Object.keys(object)))];
  if (!headers.length) throw new Error("No tabular records were found in this XML file.");
  return { headers, rows: objects };
}

function columnIndex(address: string) {
  const letters = address.match(/^[A-Z]+/i)?.[0]?.toUpperCase() || "A";
  return [...letters].reduce((number, letter) => number * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

function excelSerialDate(value: unknown) {
  const serial = Number(value);
  if (!Number.isFinite(serial) || serial < 1 || serial > 100000) return null;
  // Excel incorrectly includes 29 February 1900. Using its epoch keeps exported and
  // re-imported dates consistent with Excel's displayed date.
  const date = new Date(Math.round((serial - 25569) * 86400000));
  return Number.isNaN(date.getTime()) ? null : date.toISOString().slice(0, 10);
}

function normalizeSpreadsheetDates(data: TabularData): TabularData {
  const dateHeaders = data.headers.filter((header) =>
    /(^|\s)(date|created|updated|due)(\s|$)/i.test(header),
  );
  if (!dateHeaders.length) return data;
  return {
    ...data,
    rows: data.rows.map((row) => {
      const normalized = { ...row };
      for (const header of dateHeaders) {
        const date = excelSerialDate(normalized[header]);
        if (date) normalized[header] = date;
      }
      return normalized;
    }),
  };
}

async function unzipEntry(
  file: Uint8Array,
  entry: { offset: number; size: number; method: number },
) {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const localNameLength = view.getUint16(entry.offset + 26, true);
  const localExtraLength = view.getUint16(entry.offset + 28, true);
  const start = entry.offset + 30 + localNameLength + localExtraLength;
  const content = file.slice(start, start + entry.size);
  if (entry.method === 0) return content;
  if (entry.method !== 8 || typeof DecompressionStream === "undefined")
    throw new Error(
      "This spreadsheet uses an unsupported compression method. Save it as .xlsx or CSV and retry.",
    );
  const stream = new Blob([content])
    .stream()
    .pipeThrough(new DecompressionStream("deflate-raw" as CompressionFormat));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}
export async function parseXlsx(buffer: ArrayBuffer): Promise<SpreadsheetData> {
  const bytes = new Uint8Array(buffer),
    view = new DataView(buffer);
  let end = -1;
  for (let index = Math.max(0, bytes.length - 65557); index <= bytes.length - 4; index++)
    if (view.getUint32(index, true) === 0x06054b50) end = index;
  if (end < 0)
    throw new Error("This is not a readable .xlsx workbook. Convert it to .xlsx or CSV first.");
  const entryCount = view.getUint16(end + 10, true),
    directoryOffset = view.getUint32(end + 16, true);
  const entries = new Map<string, { offset: number; size: number; method: number }>();
  const decoder = new TextDecoder();
  let cursor = directoryOffset;
  for (let index = 0; index < entryCount; index++) {
    if (view.getUint32(cursor, true) !== 0x02014b50)
      throw new Error("The spreadsheet archive is damaged.");
    const method = view.getUint16(cursor + 10, true),
      size = view.getUint32(cursor + 20, true);
    const nameLength = view.getUint16(cursor + 28, true),
      extraLength = view.getUint16(cursor + 30, true),
      commentLength = view.getUint16(cursor + 32, true),
      offset = view.getUint32(cursor + 42, true);
    const name = decoder.decode(bytes.slice(cursor + 46, cursor + 46 + nameLength));
    entries.set(name, { offset, size, method });
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  const read = async (name: string) => {
    const entry = entries.get(name);
    if (!entry) return "";
    return decoder.decode(await unzipEntry(bytes, entry));
  };
  const workbookXml = await read("xl/workbook.xml"),
    relsXml = await read("xl/_rels/workbook.xml.rels");
  if (!workbookXml || !relsXml) throw new Error("The workbook is missing its sheet information.");
  const workbook = new DOMParser().parseFromString(workbookXml, "application/xml"),
    rels = new DOMParser().parseFromString(relsXml, "application/xml");
  const relationTargets = new Map(
    [...rels.querySelectorAll("Relationship")].map((relation) => [
      relation.getAttribute("Id") || "",
      relation.getAttribute("Target") || "",
    ]),
  );
  const stringsXml = await read("xl/sharedStrings.xml");
  const sharedStrings = stringsXml
    ? [
        ...new DOMParser().parseFromString(stringsXml, "application/xml").querySelectorAll("si"),
      ].map((item) =>
        [...item.querySelectorAll("t")].map((part) => part.textContent || "").join(""),
      )
    : [];
  const sheets: SpreadsheetData["sheets"] = [];
  for (const sheet of [...workbook.querySelectorAll("sheet")]) {
    const relationId =
      sheet.getAttribute("r:id") ||
      sheet.getAttributeNS(
        "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
        "id",
      ) ||
      "";
    const target = relationTargets.get(relationId);
    if (!target) continue;
    const path = target.startsWith("/") ? target.slice(1) : `xl/${target.replace(/^\.\//, "")}`;
    const sheetXml = await read(path);
    if (!sheetXml) continue;
    const doc = new DOMParser().parseFromString(sheetXml, "application/xml");
    const matrix: string[][] = [];
    for (const row of [...doc.querySelectorAll("sheetData row")]) {
      const values: string[] = [];
      for (const cell of [...row.querySelectorAll(":scope > c")]) {
        const position = columnIndex(cell.getAttribute("r") || "A1"),
          type = cell.getAttribute("t"),
          value = cell.querySelector("v")?.textContent || "";
        let resolved = value;
        if (type === "s") resolved = sharedStrings[Number(value)] ?? value;
        else if (type === "inlineStr")
          resolved = [...cell.querySelectorAll("is t")]
            .map((part) => part.textContent || "")
            .join("");
        values[position] = resolved;
      }
      matrix.push(values.map((value) => value ?? ""));
    }
    if (!matrix.length) continue;
    const parsed = normalizeSpreadsheetDates(
      parseDelimited(
        matrix
          .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(","))
          .join("\n"),
      ),
    );
    sheets.push({ name: sheet.getAttribute("name") || `Sheet ${sheets.length + 1}`, data: parsed });
  }
  if (!sheets.length) throw new Error("No readable worksheets were found in the spreadsheet.");
  return { sheets };
}
