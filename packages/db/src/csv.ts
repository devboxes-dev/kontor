// A field for a German Excel CSV: quotes that keep a semicolon inside the
// field from ending it, doubled inside the field.
function field(value: string): string {
  return /[";\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value;
}

// Rows of a semicolon-separated CSV, one line per row, CRLF like RFC 4180.
export function csvLines(rows: string[][]): string {
  return rows.map((row) => row.map(field).join(";")).join("\r\n") + "\r\n";
}
