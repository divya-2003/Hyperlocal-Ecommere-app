// Tiny shared CSV utilities for admin report exports.
// Cells starting with these characters are run as formulas by Excel / Sheets
// (CSV injection). Plain numbers such as -12.5 are left untouched.
const FORMULA_START = /^[=+\-@\t\r]/;

export function csvEscape(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (typeof v !== "number" && FORMULA_START.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = `'${s}`;
  if (/[",\r\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export function buildCsv<T>(rows: T[], headers: { key: string; label: string; get: (r: T) => unknown }[]): string {
  const lines: string[] = [headers.map(h => csvEscape(h.label)).join(",")];
  for (const r of rows) {
    lines.push(headers.map(h => csvEscape(h.get(r))).join(","));
  }
  return lines.join("\n");
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** Quoted CSV records, including escaped quotes and newlines within a field. */
export function parseCsvRecords(text:string):string[][] {
  const rows:string[][]=[];let row:string[]=[];let cell="";let quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
    else if(c===","&&!quoted){row.push(cell.trim());cell="";}
    else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&text[i+1]==="\n")i++;row.push(cell.trim());if(row.some(Boolean))rows.push(row);row=[];cell="";}
    else cell+=c;
  }
  if(quoted) throw new Error("CSV contains an unfinished quoted field");
  row.push(cell.trim());if(row.some(Boolean))rows.push(row);return rows;
}
