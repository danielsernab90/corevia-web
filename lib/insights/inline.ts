/**
 * Minimal, safe inline markup for article text. Supports exactly:
 *   **bold**   *italic*   [label](/internal-path)   [label](https://external)
 * No raw HTML is ever interpreted; unknown syntax stays plain text.
 */

export type InlineToken =
  | { type: "text"; text: string }
  | { type: "strong"; text: string }
  | { type: "em"; text: string }
  | { type: "link"; text: string; href: string; internal: boolean };

const TOKEN =
  /\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*|\*([^*\s][^*]*)\*/g;

function isSafeHref(href: string): boolean {
  return href.startsWith("/") && !href.startsWith("//")
    ? true
    : /^https:\/\/[^\s]+$/.test(href);
}

export function parseInline(input: string): InlineToken[] {
  const tokens: InlineToken[] = [];
  let last = 0;
  for (const match of input.matchAll(TOKEN)) {
    const index = match.index ?? 0;
    if (index > last) tokens.push({ type: "text", text: input.slice(last, index) });
    if (match[1] !== undefined) {
      const href = match[2];
      if (isSafeHref(href)) {
        tokens.push({
          type: "link",
          text: match[1],
          href,
          internal: href.startsWith("/"),
        });
      } else {
        tokens.push({ type: "text", text: match[0] });
      }
    } else if (match[3] !== undefined) {
      tokens.push({ type: "strong", text: match[3] });
    } else if (match[4] !== undefined) {
      tokens.push({ type: "em", text: match[4] });
    }
    last = index + match[0].length;
  }
  if (last < input.length) tokens.push({ type: "text", text: input.slice(last) });
  return tokens;
}

/** Plain text of an inline string (markup removed) — used for JSON-LD and reading time. */
export function inlineToPlainText(input: string): string {
  return parseInline(input)
    .map((token) => token.text)
    .join("");
}
