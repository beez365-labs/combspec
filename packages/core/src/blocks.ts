import { diagnostic, type Diagnostic } from "./diagnostics.js";
import { scanHeadings, splitLines, type Heading } from "./markdown.js";

/** A line of a file with its 1-based number. */
export interface Line {
  text: string;
  line: number;
}

/** One cell of a table, with the marker characters around it removed. */
export interface Cell {
  value: string;
  line: number;
}

export interface Table {
  /** Line of the header row. */
  line: number;
  header: string[];
  rows: Cell[][];
}

export interface ListItem {
  text: string;
  line: number;
}

export interface CodeBlock {
  lang: string;
  text: string;
  /** Line of the opening fence. */
  line: number;
}

/** What a section holds, split into the kinds of content the format uses. */
export interface Body {
  /** Line of the section's heading. */
  line: number;
  /** True when the section holds the line "None." (and no table, list or code). */
  none: boolean;
  tables: Table[];
  list: ListItem[];
  code: CodeBlock[];
  /** Free text, one paragraph per entry, without comments. */
  text: Line[];
}

/**
 * Replaces HTML comments with spaces, keeping line breaks, so they are ignored
 * everywhere and line numbers stay right (docs/format-spec.md section 2).
 */
export function stripComments(text: string): string {
  return text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, " "));
}

/** A Markdown file read for its sections. Headings inside comments and code blocks are ignored. */
export class MarkdownFile {
  readonly lines: string[];
  readonly headings: Heading[];

  constructor(
    readonly path: string,
    text: string,
  ) {
    const clean = stripComments(text);
    this.lines = splitLines(clean);
    this.headings = scanHeadings(clean);
  }

  /** The first heading with this level and text, after `after` when given. */
  find(level: number, text: string, after?: Heading): Heading | undefined {
    return this.headings.find((h) => h.level === level && h.text === text && (!after || h.line > after.line));
  }

  /** Headings of `level` between `parent` and the next heading at the parent's level or higher. */
  children(parent: Heading | undefined, level: number): Heading[] {
    const start = parent ? this.headings.indexOf(parent) + 1 : 0;
    const out: Heading[] = [];
    for (let i = start; i < this.headings.length; i++) {
      const h = this.headings[i];
      if (!h) break;
      if (parent && h.level <= parent.level) break;
      if (h.level === level) out.push(h);
    }
    return out;
  }

  /** The content directly under a heading, up to the next heading of any level. */
  body(heading: Heading): Body {
    const index = this.headings.indexOf(heading);
    const next = this.headings[index + 1];
    const end = next ? next.line - 1 : this.lines.length;
    const lines: Line[] = [];
    for (let n = heading.line + 1; n <= end; n++) lines.push({ text: this.lines[n - 1] ?? "", line: n });
    return parseBody(heading.line, lines);
  }
}

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*(\S*)/;

function parseBody(headingLine: number, lines: Line[]): Body {
  const body: Body = { line: headingLine, none: false, tables: [], list: [], code: [], text: [] };
  let sawNone = false;
  let i = 0;
  while (i < lines.length) {
    const current = lines[i];
    if (!current) break;
    const t = current.text.trim();
    if (t === "") {
      i++;
      continue;
    }
    const fence = FENCE.exec(current.text);
    if (fence?.[1]) {
      const marker = fence[1];
      const content: string[] = [];
      i++;
      while (i < lines.length) {
        const l = lines[i];
        if (!l) break;
        const close = FENCE.exec(l.text);
        if (close?.[1] && close[1][0] === marker[0] && close[1].length >= marker.length && l.text.trim() === close[1]) break;
        content.push(l.text);
        i++;
      }
      i++;
      body.code.push({ lang: (fence[2] ?? "").toLowerCase(), text: content.join("\n"), line: current.line });
      continue;
    }
    if (t.startsWith("|")) {
      const rows: Line[] = [];
      while (i < lines.length && (lines[i]?.text.trim() ?? "").startsWith("|")) {
        const l = lines[i];
        if (l) rows.push(l);
        i++;
      }
      body.tables.push(parseTable(rows));
      continue;
    }
    const item = /^\s*[-*]\s+(.*)$/.exec(current.text);
    if (item) {
      body.list.push({ text: (item[1] ?? "").trim(), line: current.line });
      i++;
      continue;
    }
    if (t === "None.") sawNone = true;
    else body.text.push({ text: t, line: current.line });
    i++;
  }
  body.none = sawNone && body.tables.length === 0 && body.list.length === 0 && body.code.length === 0;
  return body;
}

/** Splits a table row into cells, honouring `\|` escapes. */
function splitRow(text: string): string[] {
  let t = text.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|") && !t.endsWith("\\|")) t = t.slice(0, -1);
  const cells: string[] = [];
  let cell = "";
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === "\\" && t[i + 1] === "|") {
      cell += "|";
      i++;
    } else if (c === "|") {
      cells.push(cell);
      cell = "";
    } else {
      cell += c;
    }
  }
  cells.push(cell);
  return cells.map((c) => c.trim());
}

/** Removes `**bold**` and `` `code` `` markers that wrap a whole cell. */
export function cleanCell(value: string): string {
  let v = value.trim();
  for (;;) {
    const bold = /^\*\*(.*)\*\*$/.exec(v);
    if (bold) {
      v = (bold[1] ?? "").trim();
      continue;
    }
    const code = /^`([^`]*)`$/.exec(v);
    if (code) {
      v = (code[1] ?? "").trim();
      continue;
    }
    return v;
  }
}

function parseTable(rows: Line[]): Table {
  const [head, , ...rest] = rows;
  const header = head ? splitRow(head.text).map(cleanCell) : [];
  const separator = rows[1];
  const dataRows = separator && /^[\s|:-]+$/.test(separator.text) ? rest : rows.slice(1);
  return {
    line: head?.line ?? 0,
    header,
    rows: dataRows.map((r) => splitRow(r.text).map((v) => ({ value: cleanCell(v), line: r.line }))),
  };
}

/** A table row read against the expected columns. */
export type Row = Record<string, Cell>;

/**
 * Reads the one table of a section, checking its columns (CS200) and row lengths (CS201).
 * Returns null when the section has no usable table; the problem is then already reported.
 */
export function readTable(file: string, body: Body, columns: readonly string[], what: string, out: Diagnostic[]): Row[] | null {
  const table = body.tables[0];
  if (!table) {
    const found = body.text[0];
    const hint = found ? ` Found the text "${found.text.length > 60 ? `${found.text.slice(0, 57)}...` : found.text}": if the section does not apply, write "None." instead.` : "";
    out.push(diagnostic("CS200", "error", file, found?.line ?? body.line, `${what} needs a table with the columns ${columns.join(" | ")}, or "None.".${hint}`));
    return null;
  }
  if (table.header.length !== columns.length || table.header.some((h, i) => h !== columns[i])) {
    out.push(
      diagnostic("CS200", "error", file, table.line, `${what}: the table's columns must be ${columns.join(" | ")}, in that order. Found ${table.header.join(" | ") || "none"}.`),
    );
    return null;
  }
  const rows: Row[] = [];
  for (const cells of table.rows) {
    const line = cells[0]?.line ?? table.line;
    if (cells.length !== columns.length) {
      out.push(diagnostic("CS201", "error", file, line, `${what}: this row has ${cells.length} cells; it needs ${columns.length} (${columns.join(" | ")}).`));
      continue;
    }
    const row: Row = {};
    columns.forEach((c, i) => {
      row[c] = cells[i] ?? { value: "", line };
    });
    rows.push(row);
  }
  return rows;
}

/** Reads a two-column key and value table with an empty header row, such as General. */
export function readKeyValues(file: string, body: Body, what: string, out: Diagnostic[]): Map<string, Cell> | null {
  const table = body.tables[0];
  if (!table) {
    out.push(diagnostic("CS200", "error", file, body.line, `${what} needs a two-column table of keys and values.`));
    return null;
  }
  if (table.header.length !== 2) {
    out.push(diagnostic("CS200", "error", file, table.line, `${what}: the table must have two columns, keys and values, with an empty header row.`));
    return null;
  }
  const map = new Map<string, Cell>();
  for (const cells of table.rows) {
    const [key, value] = cells;
    if (!key || cells.length !== 2) {
      out.push(diagnostic("CS201", "error", file, key?.line ?? table.line, `${what}: each row needs a key and a value.`));
      continue;
    }
    map.set(key.value, value ?? { value: "", line: key.line });
  }
  return map;
}

/** True for a cell that is empty or "-", which mean "not given". */
export function isBlank(cell: Cell | undefined): boolean {
  return !cell || cell.value === "" || cell.value === "-";
}
