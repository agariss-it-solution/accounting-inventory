type WorkbookData = { headers: unknown[]; rows: unknown[][]; sheetName?: string };

const encoder = new TextEncoder();
const xml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

function columnName(index: number) {
  let value = index + 1, name = "";
  while (value > 0) { const remainder = (value - 1) % 26; name = String.fromCharCode(65 + remainder) + name; value = Math.floor((value - 1) / 26); }
  return name;
}

function excelDate(value: unknown) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value;
  if (typeof value !== "string" || !value.trim()) return null;
  const text = value.trim();
  let match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
  if (match) return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), Number(match[4] || 0), Number(match[5] || 0), Number(match[6] || 0));
  match = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (match) return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  return null;
}

function cellXml(value: unknown, address: string, header: string, alternate: boolean) {
  const isDateColumn = /(^|\b)(date|created|updated|due)(\b|$)/i.test(header);
  const date = isDateColumn ? excelDate(value) : null;
  const alternateStyle = alternate ? 2 : 9;
  if (date) {
    const serial = date.getTime() / 86400000 + 25569;
    return `<c r="${address}" s="${alternate ? 6 : 5}"><v>${serial.toFixed(8)}</v></c>`;
  }
  if (typeof value === "number" && Number.isFinite(value)) {
    const currency = /amount|total|price|rate|balance|discount|tax|paid|received|profit|loss|debit|credit|opening|closing|cash|sale|purchase/i.test(header);
    return `<c r="${address}" s="${alternate ? (currency ? 8 : 7) : (currency ? 4 : 3)}"><v>${value}</v></c>`;
  }
  if (typeof value === "string" && /amount|total|price|rate|balance|discount|tax|paid|received|profit|loss|debit|credit|opening|closing|cash|sale|purchase|quantity|\bqty\b|stock|limit|points|percent|%/i.test(header)) {
    const numeric = Number(value.replaceAll(",", "").replace(/₹/g, "").trim());
    if (value.trim() && Number.isFinite(numeric)) {
      const currency = /amount|total|price|rate|balance|discount|tax|paid|received|profit|loss|debit|credit|opening|closing|cash|sale|purchase/i.test(header);
      return `<c r="${address}" s="${alternate ? (currency ? 8 : 7) : (currency ? 4 : 3)}"><v>${numeric}</v></c>`;
    }
  }
  if (typeof value === "boolean") return `<c r="${address}" s="${alternate ? 2 : 0}" t="b"><v>${value ? 1 : 0}</v></c>`;
  if (value == null || value === "") return `<c r="${address}" s="${alternateStyle}"/>`;
  const displayObject = (entry: unknown): string => {
    if (Array.isArray(entry)) return entry.map((item, index) => `${index + 1}. ${displayObject(item)}`).join("\n");
    if (entry && typeof entry === "object") return Object.entries(entry as Record<string, unknown>).map(([key, item]) => `${key.replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/\b\w/g, (letter) => letter.toUpperCase())}: ${item == null ? "" : typeof item === "object" ? JSON.stringify(item) : String(item)}`).join(" | ");
    return String(entry ?? "");
  };
  const text = typeof value === "object" ? displayObject(value) : String(value);
  return `<c r="${address}" s="${alternateStyle}" t="inlineStr"><is><t xml:space="preserve">${xml(text)}</t></is></c>`;
}

function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function u16(value: number) { return [value & 255, (value >>> 8) & 255]; }
function u32(value: number) { return [value & 255, (value >>> 8) & 255, (value >>> 16) & 255, (value >>> 24) & 255]; }

function zipStore(entries: { name: string; contents: string }[]) {
  const localParts: Uint8Array[] = [], centralParts: Uint8Array[] = [];
  let localOffset = 0;
  for (const entry of entries) {
    const name = encoder.encode(entry.name), data = encoder.encode(entry.contents), checksum = crc32(data);
    const local = new Uint8Array([
      ...u32(0x04034b50), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(checksum), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0),
      ...name, ...data,
    ]);
    localParts.push(local);
    const central = new Uint8Array([
      ...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(checksum), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(localOffset),
      ...name,
    ]);
    centralParts.push(central); localOffset += local.length;
  }
  const centralDirectory = new Uint8Array(centralParts.reduce((sum, part) => sum + part.length, 0));
  let centralOffset = 0;
  for (const part of centralParts) { centralDirectory.set(part, centralOffset); centralOffset += part.length; }
  const end = new Uint8Array([
    ...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(entries.length), ...u16(entries.length), ...u32(centralDirectory.length), ...u32(localOffset), ...u16(0),
  ]);
  const result = new Uint8Array(localOffset + centralDirectory.length + end.length);
  let position = 0;
  for (const part of localParts) { result.set(part, position); position += part.length; }
  result.set(centralDirectory, position); position += centralDirectory.length; result.set(end, position);
  return result;
}

export function createExcelWorkbook({ headers, rows, sheetName = "Data" }: WorkbookData) {
  const maxColumns = Math.max(headers.length, ...rows.map((row) => row.length), 1);
  const safeHeaders = Array.from({ length: maxColumns }, (_, index) => headers[index] ?? `Column ${index + 1}`);
  const columnWidths = safeHeaders.map((header, index) => {
    const longest = rows.reduce((width, row) => Math.max(width, String(row[index] ?? "").length), String(header).length);
    return Math.max(12, Math.min(42, longest + 2));
  });
  const lastColumn = columnName(maxColumns - 1), lastRow = rows.length + 1;
  const headerCells = safeHeaders.map((header, index) => `<c r="${columnName(index)}1" s="1" t="inlineStr"><is><t>${xml(String(header))}</t></is></c>`).join("");
  const bodyRows = rows.map((row, rowIndex) => {
    const excelRow = rowIndex + 2, alternate = rowIndex % 2 === 1;
    const wrappedLines = safeHeaders.reduce<number>((maxLines, _header, columnIndex) => {
      const text = row[columnIndex] == null ? "" : typeof row[columnIndex] === "object" ? JSON.stringify(row[columnIndex]) : String(row[columnIndex]);
      return Math.max(maxLines, Math.ceil(text.length / Math.max(10, columnWidths[columnIndex] - 2)));
    }, 1);
    const height = Math.min(120, Math.max(23, wrappedLines * 15 + 8));
    return `<row r="${excelRow}" ht="${height}" customHeight="1">${safeHeaders.map((header, columnIndex) => cellXml(row[columnIndex], `${columnName(columnIndex)}${excelRow}`, String(header), alternate)).join("")}</row>`;
  }).join("");
  const headerLines = Math.max(...safeHeaders.map((header, index) => Math.ceil(String(header).length / Math.max(10, columnWidths[index] - 2))));
  const headerHeight = Math.max(32, Math.min(60, headerLines * 16 + 12));
  const name = sheetName.replace(/[\\/?*\[\]:]/g, " ").slice(0, 31) || "Data";
  const worksheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><dimension ref="A1:${lastColumn}${lastRow}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="23"/><cols>${columnWidths.map((width, index) => `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join("")}</cols><sheetData><row r="1" ht="${headerHeight}" customHeight="1">${headerCells}</row>${bodyRows}</sheetData><autoFilter ref="A1:${lastColumn}${lastRow}"/><pageMargins left="0.25" right="0.25" top="0.5" bottom="0.5" header="0.2" footer="0.2"/></worksheet>`;
  const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="#,##0.00;[Red]-#,##0.00"/></numFmts><fonts count="2"><font><sz val="10"/><name val="Calibri"/><color rgb="FF263A5C"/></font><font><b/><sz val="10"/><name val="Calibri"/><color rgb="FFFFFFFF"/></font></fonts><fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF185D50"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF3F7FA"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFE1E8EF"/></left><right style="thin"><color rgb="FFE1E8EF"/></right><top style="thin"><color rgb="FFE1E8EF"/></top><bottom style="thin"><color rgb="FFE1E8EF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="center" horizontal="left" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="4" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf><xf numFmtId="14" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf><xf numFmtId="14" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment vertical="center" horizontal="center"/></xf><xf numFmtId="4" fontId="0" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf><xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" horizontal="right"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  return zipStore([
    { name: "[Content_Types].xml", contents: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>` },
    { name: "_rels/.rels", contents: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { name: "xl/workbook.xml", contents: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${xml(name)}" sheetId="1" r:id="rId1"/></sheets></workbook>` },
    { name: "xl/_rels/workbook.xml.rels", contents: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` },
    { name: "xl/worksheets/sheet1.xml", contents: worksheet },
    { name: "xl/styles.xml", contents: styles },
  ]);
}

export function downloadExcelWorkbook(filename: string, workbook: WorkbookData) {
  const content = createExcelWorkbook(workbook);
  const url = URL.createObjectURL(new Blob([content.buffer as ArrayBuffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }));
  const anchor = document.createElement("a"); anchor.href = url; anchor.download = filename.toLowerCase().endsWith(".xlsx") ? filename : `${filename}.xlsx`; anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
