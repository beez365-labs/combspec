/** A Markdown ATX heading (`## Title`) found outside code blocks. */
export interface Heading {
  level: number;
  text: string;
  /** 1-based line number. */
  line: number;
}

/** Splits text into lines, accepting LF and CRLF. */
export function splitLines(text: string): string[] {
  return text.replace(/^﻿/, "").split(/\r?\n/);
}

const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const FENCE = /^ {0,3}(`{3,}|~{3,})/;

/**
 * Finds the ATX headings in a Markdown document, skipping fenced code blocks
 * so that a `#` line inside a sample is not taken for a heading.
 */
export function scanHeadings(text: string): Heading[] {
  const lines = splitLines(text);
  const headings: Heading[] = [];
  let fence: string | null = null;

  lines.forEach((raw, index) => {
    const fenceMatch = FENCE.exec(raw);
    if (fence !== null) {
      if (fenceMatch?.[1] && fenceMatch[1][0] === fence[0] && fenceMatch[1].length >= fence.length) {
        fence = null;
      }
      return;
    }
    if (fenceMatch?.[1]) {
      fence = fenceMatch[1];
      return;
    }
    const m = HEADING.exec(raw);
    if (m?.[1]) {
      headings.push({ level: m[1].length, text: (m[2] ?? "").trim(), line: index + 1 });
    }
  });

  return headings;
}

/**
 * True when the lines between two headings hold nothing but blank lines.
 * `from` and `to` are 1-based line numbers; the range is exclusive of both.
 */
export function isBlankBetween(lines: string[], from: number, to: number): boolean {
  for (let n = from + 1; n < to; n++) {
    if ((lines[n - 1] ?? "").trim() !== "") return false;
  }
  return true;
}
