import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(join(root, rel), "utf8");

test("siteConfig brands CoreVia Software as the primary entity name", () => {
  const site = read("lib/site.ts");
  assert.match(site, /name:\s*"CoreVia Software"/);
  assert.match(site, /shortName:\s*"CoreVia"/);
});

test("Organization JSON-LD uses CoreVia Software with CoreVia alternateName", () => {
  const org = read("components/seo/organization-json-ld.tsx");
  assert.match(org, /name:\s*siteConfig\.name/);
  assert.match(org, /alternateName:\s*siteConfig\.shortName/);
  assert.match(org, /Medellín/);
  assert.match(org, /areaServed/);
  assert.doesNotMatch(org, /alternateName:\s*"CoreVia Software"/);
});

test("homepage metadata follows the approved bilingual brand + service framing", () => {
  const en = JSON.parse(read("messages/en.json")).Metadata;
  const es = JSON.parse(read("messages/es.json")).Metadata;
  assert.equal(
    en.title,
    "CoreVia Software | Custom Software Development & Web Design"
  );
  assert.equal(
    es.title,
    "CoreVia Software | Desarrollo de Software y Diseño Web en Medellín"
  );
  assert.match(en.description, /Colombia and the United States/);
  assert.match(es.description, /Colombia y Estados Unidos/);
  assert.equal(en.titleTemplate, "%s | CoreVia Software");
  assert.equal(es.titleTemplate, "%s | CoreVia Software");
});

test("bare origin permanently redirects to the English homepage", () => {
  const mw = read("middleware.ts");
  assert.match(mw, /pathname === "\/"/);
  assert.match(mw, /pathname = "\/en"/);
  assert.match(mw, /redirect\(url,\s*308\)/);
});

test("footer exposes the consultation booking destination", () => {
  const nav = read("lib/navigation.ts");
  assert.match(nav, /book-consultation/);
  assert.match(nav, /consultation/);
  const en = JSON.parse(read("messages/en.json")).Footer;
  const es = JSON.parse(read("messages/es.json")).Footer;
  assert.equal(en.consultation, "Free Consultation");
  assert.equal(es.consultation, "Consulta Gratuita");
  assert.match(en.serviceArea, /Medellín/);
  assert.match(es.serviceArea, /Medellín/);
});

test("SEO monitoring documentation exists with Search Console baseline", () => {
  const doc = read("docs/SEO_MONITORING.md");
  assert.match(doc, /corevia-software\.com/);
  assert.match(doc, /Total clicks/);
  assert.match(doc, /book-consultation/);
  assert.match(doc, /validate:seo/);
  assert.match(doc, /#organization/);
});
