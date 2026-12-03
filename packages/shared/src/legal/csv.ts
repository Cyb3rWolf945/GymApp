// CSV for the data export (RFC 4180): a header row, comma separated, quotes doubled, CRLF line ends.

/** One cell as text: nothing for null, ISO for dates, JSON for objects and arrays, quoted when it needs to be. */
export function csvCell(value: unknown): string {
  let text: string;
  if (value === null || value === undefined) text = '';
  else if (value instanceof Date) text = Number.isNaN(value.getTime()) ? '' : value.toISOString();
  else if (typeof value === 'object') text = JSON.stringify(value);
  else text = String(value);
  // Spreadsheet formula injection: a cell that starts with = + - @ is read as a formula when the file is opened in Excel.
  // Numbers (a negative weight) are real numbers, not text, so only strings are touched.
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

/** The columns of a list of rows: the first row's keys in order, then any key later rows add. */
export function csvColumns(rows: readonly Record<string, unknown>[]): string[] {
  const seen = new Set<string>();
  for (const r of rows) for (const k of Object.keys(r)) seen.add(k);
  return [...seen];
}

/** Rows as CSV with a header. With no rows the header is just the given columns (so an empty area still shows its shape). */
export function toCsv(rows: readonly Record<string, unknown>[], columns: readonly string[] = csvColumns(rows)): string {
  const lines = [columns.map(csvCell).join(',')];
  for (const r of rows) lines.push(columns.map((c) => csvCell(r[c])).join(','));
  return lines.join('\r\n') + '\r\n';
}
