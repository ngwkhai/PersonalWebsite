/**
 * Rows to CSV (RFC 4180), opened correctly by Excel and Numbers: a UTF-8 BOM
 * so Vietnamese text is not mangled, CRLF line ends, and objects written as
 * JSON in their cell.
 *
 * A cell starting with = + - @ is prefixed with an apostrophe: these rows hold
 * text visitors typed, and a spreadsheet would otherwise run it as a formula.
 */
function cell(value: unknown): string {
  if (value === null || value === undefined) return '';
  let text =
    value instanceof Date
      ? value.toISOString()
      : typeof value === 'object'
        ? JSON.stringify(value)
        : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function toCsv(rows: Record<string, unknown>[], columns?: string[]): string {
  const headers = columns ?? [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const lines = [
    headers.map(cell).join(','),
    ...rows.map((row) => headers.map((h) => cell(row[h])).join(',')),
  ];
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}
