import { inlineToPlainText } from "./inline.ts";
import type { InsightArticleLocale } from "./types.ts";

/** Average adult silent-reading speed used for the estimate (words per minute). */
export const READING_WORDS_PER_MINUTE = 200;

function countWords(text: string): number {
  const words = text.trim().match(/\S+/g);
  return words ? words.length : 0;
}

function appendBlocks(parts: string[], blocks: InsightArticleLocale["body"]) {
  for (const block of blocks) {
    switch (block.type) {
      case "h2":
      case "h3":
      case "p":
        parts.push(inlineToPlainText(block.text));
        break;
      case "ul":
      case "ol":
        parts.push(...block.items.map(inlineToPlainText));
        break;
      case "callout":
        if (block.title) parts.push(block.title);
        parts.push(...block.paragraphs.map(inlineToPlainText));
        break;
      case "table":
        parts.push(block.caption, ...block.columns);
        for (const row of block.rows) parts.push(...row.map(inlineToPlainText));
        break;
      case "figure":
        parts.push(block.alt);
        break;
      case "calculator":
      case "assessment":
        // Interactive UI — excluded from reading-time word count.
        break;
    }
  }
}

/** Plain text of everything a visitor reads in the article (body + FAQ). */
export function articlePlainText(content: InsightArticleLocale): string {
  const parts: string[] = [content.title, content.excerpt];
  appendBlocks(parts, content.body);
  for (const item of content.faq ?? []) {
    parts.push(item.question, inlineToPlainText(item.answer));
  }
  if (content.closingBody) appendBlocks(parts, content.closingBody);
  return parts.join(" ");
}

export function estimateReadingMinutes(content: InsightArticleLocale): number {
  const words = countWords(articlePlainText(content));
  return Math.max(1, Math.ceil(words / READING_WORDS_PER_MINUTE));
}

export function countArticleWords(content: InsightArticleLocale): number {
  return countWords(articlePlainText(content));
}
