/**
 * RFC 4180: quote every field and double any inner quotes. Names are typed by the
 * audience, and a spreadsheet runs a cell that starts with = + - or @, so those get
 * a leading apostrophe.
 */
export function toCsv(rows: Record<string, string | number>[]): string {
  const headers = Object.keys(rows[0] ?? {});
  const cell = (v: string | number | undefined) =>
    `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
  return [headers, ...rows.map((r) => headers.map((h) => r[h]))]
    .map((cols) => cols.map(cell).join(','))
    .join('\r\n');
}
