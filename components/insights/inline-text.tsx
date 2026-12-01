import { Fragment } from "react";

import { Link } from "@/i18n/navigation";
import { parseInline } from "@/lib/insights/inline";

const LINK_CLASS =
  "font-medium text-[#0a76a8] underline decoration-[#0a76a8]/40 underline-offset-4 transition-colors hover:decoration-current focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-ring/50 dark:text-primary dark:decoration-primary/40";

/**
 * Renders article text with the restricted inline syntax (`**bold**`,
 * `*italic*`, `[label](/path)`). Internal links keep the visitor's language;
 * external links open safely in a new tab.
 */
export function InlineText({ text }: { text: string }) {
  return (
    <>
      {parseInline(text).map((token, index) => {
        switch (token.type) {
          case "strong":
            return (
              <strong key={index} className="font-semibold text-foreground">
                {token.text}
              </strong>
            );
          case "em":
            return <em key={index}>{token.text}</em>;
          case "link":
            return token.internal ? (
              <Link key={index} href={token.href} className={LINK_CLASS}>
                {token.text}
              </Link>
            ) : (
              <a
                key={index}
                href={token.href}
                target="_blank"
                rel="noopener noreferrer"
                className={LINK_CLASS}
              >
                {token.text}
              </a>
            );
          default:
            return <Fragment key={index}>{token.text}</Fragment>;
        }
      })}
    </>
  );
}
