export type Severity = "error" | "warning";

/** One problem found in the input, pointing at a file and line. */
export interface Diagnostic {
  /** Stable code, listed in docs/format-spec.md section 7. */
  code: string;
  severity: Severity;
  /** Path relative to the API folder, with forward slashes. */
  file: string;
  /** 1-based line. 0 when the problem is about the whole file. */
  line: number;
  /** 1-based column. */
  column: number;
  /** What is wrong and what to change, in plain English. */
  message: string;
}

export function diagnostic(
  code: string,
  severity: Severity,
  file: string,
  line: number,
  message: string,
  column = 1,
): Diagnostic {
  return { code, severity, file, line, column, message };
}

/** Formats a diagnostic the way compilers do, so editors can link to it. */
export function formatDiagnostic(d: Diagnostic): string {
  const where = d.line > 0 ? `${d.file}:${d.line}:${d.column}` : d.file;
  return `${where} ${d.severity} ${d.code} ${d.message}`;
}

/** Sorts by file, then line, then column, so output is stable. */
export function sortDiagnostics(list: Diagnostic[]): Diagnostic[] {
  return [...list].sort(
    (a, b) =>
      (a.file < b.file ? -1 : a.file > b.file ? 1 : 0) ||
      a.line - b.line ||
      a.column - b.column ||
      (a.code < b.code ? -1 : a.code > b.code ? 1 : 0),
  );
}

export function hasErrors(list: Diagnostic[]): boolean {
  return list.some((d) => d.severity === "error");
}
