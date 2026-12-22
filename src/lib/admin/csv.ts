/** Excel-friendly CSV: UTF-8 with a byte-order mark for Arabic. Cells that could run as formulas are neutralised, because names and notes are typed by the public. */
export function csv(head: string[], rows: (string | number | null | undefined | Date)[][]): string {
  const cell = (v: string | number | null | undefined | Date) => {
    if (v == null) return ""; if (typeof v === "number") return String(v);
    let s = v instanceof Date ? v.toISOString() : v; if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return `\ufeff${[head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n")}\r\n`;
}
