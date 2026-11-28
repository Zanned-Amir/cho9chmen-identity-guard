import { APP_TIMEZONE } from 'src/common/constant/time.constant';

// Plain CSV generation — no csv/xlsx library exists anywhere in this
// backend today. ExportModal's format picker still offers "xlsx" in the
// UI, but every export from this app is actually a CSV file underneath
// (Excel opens CSV natively) rather than adding a new dependency for a
// low-priority export feature.

type CsvValue = string | number | Date | null | undefined;

// Excel splits columns on the system list separator, which is ";" on a
// French Windows. With "," every row landed in the first column.
const CSV_SEPARATOR = ';';

const dateFormatter = new Intl.DateTimeFormat('fr-FR', {
  timeZone: APP_TIMEZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

function escapeCsvField(value: CsvValue): string {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return dateFormatter.format(value);
  // Decimal comma, as a French Excel expects: "117.5" would read as text.
  if (typeof value === 'number') {
    return Number.isFinite(value) ? String(value).replace('.', ',') : '';
  }

  let str = value;
  // Excel runs a cell starting with =, +, - or @ as a formula.
  if (/^[=+\-@\t\r]/.test(str)) str = `'${str}`;
  if (/[;",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers: string[], rows: CsvValue[][]): string {
  const lines = [headers.map(escapeCsvField).join(CSV_SEPARATOR)];
  for (const row of rows) {
    lines.push(row.map(escapeCsvField).join(CSV_SEPARATOR));
  }
  // BOM so Excel opens UTF-8 accented characters (é, à…) correctly instead
  // of mangling them.
  return '﻿' + lines.join('\r\n');
}
