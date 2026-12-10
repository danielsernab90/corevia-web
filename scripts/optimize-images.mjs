#!/usr/bin/env node
/**
 * Incremental local image optimization (Sharp) for CoreVia Software.
 *
 * Strategies:
 * - generate: resize/compress into public/images/optimized/{id}@{w}.webp
 * - direct: register an existing public asset as a single static output (no recompress)
 * - preserve: document special-purpose assets that stay outside static delivery migration
 *
 * Integrity (Phase 6):
 * - Persist SHA-256 per output (detects same-size binary corruption).
 * - Validate path + bytes + sha256 (+ dimensions/format for generate).
 * - Never silently regenerate from a lossy derivative when the master is unavailable.
 * - Optional archived + externalBackup fields for future offline masters (Drive).
 *
 * Portfolio screenshots are registered from lib/portfolio/registry.data.json using
 * explicit heuristics (not a blind public/ glob). Marketing/insights jobs are listed
 * manually below.
 *
 * Preserves originals. Skips work when source hash + config hash + outputs match.
 * Orphan cleanup is limited to public/images/optimized/*.webp owned by this pipeline.
 */
import { createHash } from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const MANIFEST_PATH = path.join(ROOT, "image-manifest.json");
const EXTERNAL_MASTERS_PATH = path.join(ROOT, "image-external-masters.json");
const OUT_DIR = path.join(ROOT, "public", "images", "optimized");
const DOCS_PATH = path.join(ROOT, "docs", "IMAGE_OPTIMIZATION.md");
const REGISTRY_PATH = path.join(ROOT, "lib", "portfolio", "registry.data.json");

async function loadExternalMasterOverlays() {
  try {
    const raw = await fs.readFile(EXTERNAL_MASTERS_PATH, "utf8");
    const data = JSON.parse(raw);
    const byJobId = new Map();
    for (const master of data.masters ?? []) {
      if (!master?.jobId) continue;
      byJobId.set(master.jobId, master);
    }
    return byJobId;
  } catch {
    return new Map();
  }
}

function applyExternalMasterOverlay(job, overlays) {
  const overlay = overlays.get(job.id);
  if (!overlay) return job;
  return {
    ...job,
    archived: Boolean(overlay.archived),
    externalBackup: overlay.externalBackup
      ? { ...overlay.externalBackup }
      : job.externalBackup,
  };
}

/** Manual marketing / insights / brand jobs (controlled explicit registry). */
const MANUAL_JOBS = [
  // Insights WebP — already lean; serve directly.
  {
    id: "insights-website-cost-featured",
    strategy: "direct",
    source: "public/images/insights/website-cost-colombia-2026/featured.webp",
  },
  {
    id: "insights-automation-featured",
    strategy: "direct",
    source:
      "public/images/insights/business-processes-automate-ai-2026/automatizacion-empresarial-ia-2026.webp",
  },
  {
    id: "insights-automation-crm",
    strategy: "direct",
    source:
      "public/images/insights/business-processes-automate-ai-2026/automatizacion-atencion-clientes-crm.webp",
  },
  {
    id: "insights-automation-inventory",
    strategy: "direct",
    source:
      "public/images/insights/business-processes-automate-ai-2026/automatizacion-pedidos-inventario-empresarial.webp",
  },
  {
    id: "insights-automation-finance",
    strategy: "direct",
    source:
      "public/images/insights/business-processes-automate-ai-2026/automatizacion-financiera-documentos-dashboards.webp",
  },
  {
    id: "insights-automation-consulting",
    strategy: "direct",
    source:
      "public/images/insights/business-processes-automate-ai-2026/consultoria-automatizacion-transformacion-digital.webp",
  },
  {
    id: "insights-excel-featured",
    strategy: "direct",
    source:
      "public/images/insights/excel-vs-custom-software/excel-vs-software-a-medida.webp",
  },
  {
    id: "insights-excel-limitaciones",
    strategy: "direct",
    source:
      "public/images/insights/excel-vs-custom-software/limitaciones-excel-gestion-empresarial.webp",
  },
  {
    id: "insights-excel-dashboard",
    strategy: "direct",
    source:
      "public/images/insights/excel-vs-custom-software/dashboard-software-empresarial-a-medida.webp",
  },
  {
    id: "insights-excel-integracion",
    strategy: "direct",
    source:
      "public/images/insights/excel-vs-custom-software/software-integracion-departamentos-empresariales.webp",
  },
  {
    id: "insights-excel-restaurantes",
    strategy: "direct",
    source:
      "public/images/insights/excel-vs-custom-software/software-a-medida-gestion-restaurantes.webp",
  },
  {
    id: "insights-excel-migracion",
    strategy: "direct",
    source:
      "public/images/insights/excel-vs-custom-software/migracion-excel-software-personalizado.webp",
  },
  {
    id: "insights-excel-inversion",
    strategy: "direct",
    source:
      "public/images/insights/excel-vs-custom-software/inversion-software-personalizado-crecimiento-empresarial.webp",
  },
  {
    id: "insights-inventory-featured",
    strategy: "direct",
    source:
      "public/images/insights/inventory-management-software-small-businesses/software-inventarios-pequenas-empresas.webp",
  },
  {
    id: "insights-inventory-operations",
    strategy: "direct",
    source:
      "public/images/insights/inventory-management-software-small-businesses/como-funciona-sistema-control-inventarios.webp",
  },
  {
    id: "insights-inventory-analytics",
    strategy: "direct",
    source:
      "public/images/insights/inventory-management-software-small-businesses/beneficios-software-inventarios-reportes-ventas.webp",
  },
  {
    id: "insights-inventory-integrations",
    strategy: "direct",
    source:
      "public/images/insights/inventory-management-software-small-businesses/integracion-software-inventarios-facturacion.webp",
  },
  {
    id: "insights-google-visibility-featured",
    strategy: "direct",
    source:
      "public/images/insights/how-to-get-your-business-on-google-and-google-maps/como-aparecer-en-google-y-google-maps.webp",
  },
  {
    id: "insights-google-visibility-discovery",
    strategy: "direct",
    source:
      "public/images/insights/how-to-get-your-business-on-google-and-google-maps/encontrar-negocios-locales-google-maps.webp",
  },
  {
    id: "insights-google-visibility-profile",
    strategy: "direct",
    source:
      "public/images/insights/how-to-get-your-business-on-google-and-google-maps/configurar-perfil-empresa-google.webp",
  },
  {
    id: "insights-google-visibility-website",
    strategy: "direct",
    source:
      "public/images/insights/how-to-get-your-business-on-google-and-google-maps/pagina-web-posicionamiento-google.webp",
  },
  {
    id: "insights-landing-vs-website-featured",
    strategy: "direct",
    source:
      "public/images/insights/landing-page-vs-professional-website/006-landing-page-vs-professional-website.webp",
  },
  {
    id: "insights-landing-vs-website-landing-example",
    strategy: "direct",
    source:
      "public/images/insights/landing-page-vs-professional-website/006-landing-page-example.webp",
  },
  {
    id: "insights-landing-vs-website-professional-example",
    strategy: "direct",
    source:
      "public/images/insights/landing-page-vs-professional-website/006-professional-website-example.webp",
  },
  {
    id: "insights-pos-featured",
    strategy: "direct",
    source:
      "public/images/insights/pos-systems-for-small-businesses/007-pos-system-small-business.webp",
  },
  {
    id: "insights-pos-restaurant",
    strategy: "direct",
    source:
      "public/images/insights/pos-systems-for-small-businesses/007-restaurant-pos-order-management.webp",
  },
  {
    id: "insights-pos-analytics",
    strategy: "direct",
    source:
      "public/images/insights/pos-systems-for-small-businesses/007-pos-sales-analytics-dashboard.webp",
  },

  // Heroes / consultation (oversized PNG masters)
  {
    id: "hero-devices",
    strategy: "generate",
    source: "public/images/hero-devices.png",
    widths: [640, 960, 1280],
    quality: 82,
    preserveAlpha: true,
  },
  {
    id: "hero-illustration",
    strategy: "generate",
    source: "public/images/hero-illustration.png",
    widths: [640, 960, 1280],
    quality: 82,
    preserveAlpha: true,
  },

  // Locale home visuals (transparency required)
  {
    id: "built-around-business-en",
    strategy: "generate",
    source: "public/images/home/built-around-business-en-transparent.png",
    widths: [640, 1024],
    quality: 86,
    preserveAlpha: true,
  },
  {
    id: "built-around-business-es",
    strategy: "generate",
    source: "public/images/home/built-around-business-es-transparent.png",
    widths: [640, 1024],
    quality: 86,
    preserveAlpha: true,
  },

  // Team / about
  {
    id: "team-johana-arcila",
    strategy: "generate",
    source: "public/images/team/johana-arcila.jpg",
    widths: [420, 840],
    quality: 82,
    preserveAlpha: false,
  },
  {
    id: "team-sofia-villa",
    strategy: "generate",
    source: "public/images/team/sofia-villa.jpg",
    widths: [420, 840],
    quality: 82,
    preserveAlpha: false,
  },
  {
    id: "about-founder",
    strategy: "generate",
    source: "public/images/about-founder.jpg",
    widths: [360, 720],
    quality: 82,
    preserveAlpha: false,
  },

  // Nav logos (small display, keep alpha)
  {
    id: "logo-nav-light",
    strategy: "generate",
    source: "public/logos/corevia-nav-logo-light.png",
    widths: [111, 222],
    quality: 90,
    preserveAlpha: true,
  },
  {
    id: "logo-nav-dark",
    strategy: "generate",
    source: "public/logos/corevia-nav-logo-dark.png",
    widths: [111, 222],
    quality: 90,
    preserveAlpha: true,
  },
  {
    id: "logo-3d-white",
    strategy: "direct",
    source: "public/logos/corevia-logo-3d-white.png",
  },

  // Featured-work / product evidence (large PNGs)
  {
    id: "work-financial-report",
    strategy: "generate",
    source: "public/images/work-financial-report.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-property-portfolio",
    strategy: "generate",
    source: "public/images/work-property-portfolio.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-vida-green-market",
    strategy: "generate",
    source: "public/images/work-vida-green-market.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-juice-delivery",
    strategy: "generate",
    source: "public/images/work-juice-delivery.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-alchones-dashboard",
    strategy: "generate",
    source: "public/images/work-alchones-dashboard.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-alchones-payments",
    strategy: "generate",
    source: "public/images/work-alchones-payments.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-alchones-reports",
    strategy: "generate",
    source: "public/images/work-alchones-reports.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-alchones-players",
    strategy: "generate",
    source: "public/images/work-alchones-players.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-cleaningos-agenda",
    strategy: "generate",
    source: "public/images/work-cleaningos-agenda.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-cleaningos-clients",
    strategy: "generate",
    source: "public/images/work-cleaningos-clients.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-cleaningos-expenses",
    strategy: "generate",
    source: "public/images/work-cleaningos-expenses.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-lending-route",
    strategy: "generate",
    source: "public/images/work-lending-route.png",
    widths: [750, 1280],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-lending-new-loan",
    strategy: "generate",
    source: "public/images/work-lending-new-loan.png",
    widths: [960, 1600],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-lending-register-client",
    strategy: "generate",
    source: "public/images/work-lending-register-client.png",
    widths: [960, 1600],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-lending-operations",
    strategy: "generate",
    source: "public/images/work-lending-operations.png",
    widths: [960, 1600],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-lending-operations-2",
    strategy: "generate",
    source: "public/images/work-lending-operations-2.png",
    widths: [960, 1600],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-lending-client",
    strategy: "generate",
    source: "public/images/work-lending-client.png",
    widths: [960, 1600],
    quality: 84,
    preserveAlpha: false,
  },
  {
    id: "work-lending-loans",
    strategy: "generate",
    source: "public/images/work-lending-loans.png",
    widths: [960, 1600],
    quality: 84,
    preserveAlpha: false,
  },

  // Homepage automation phone screenshots (already moderate JPGs)
  {
    id: "home-massage-services",
    strategy: "direct",
    source: "public/images/home/massage-automation-services.jpg",
  },
  {
    id: "home-massage-scheduling",
    strategy: "direct",
    source: "public/images/home/massage-automation-scheduling.jpg",
  },
  {
    id: "home-massage-confirmation",
    strategy: "direct",
    source: "public/images/home/massage-automation-confirmation.jpg",
  },
  {
    id: "home-ordering-main",
    strategy: "direct",
    source: "public/images/home/automated-ordering-main.jpg",
  },
  {
    id: "home-ordering-customize",
    strategy: "direct",
    source: "public/images/home/automated-ordering-customize.jpg",
  },
  {
    id: "home-ordering-cart",
    strategy: "direct",
    source: "public/images/home/automated-ordering-cart.jpg",
  },

  // Special-purpose — stay unchanged (metadata / branding / cinematic)
  {
    id: "preserve-social-share-en",
    strategy: "preserve",
    source: "public/images/social/corevia-social-share-en.png",
  },
  {
    id: "preserve-social-share-es",
    strategy: "preserve",
    source: "public/images/social/corevia-social-share-es.png",
  },
  {
    id: "preserve-insights-og-website-cost",
    strategy: "preserve",
    source: "public/images/insights/website-cost-colombia-2026/og.jpg",
  },
  {
    id: "preserve-insights-og-automation",
    strategy: "preserve",
    source: "public/images/insights/business-processes-automate-ai-2026/og.jpg",
  },
  {
    id: "preserve-insights-og-excel",
    strategy: "preserve",
    source: "public/images/insights/excel-vs-custom-software/og.jpg",
  },
  {
    id: "preserve-insights-og-inventory",
    strategy: "preserve",
    source:
      "public/images/insights/inventory-management-software-small-businesses/og.jpg",
  },
  {
    id: "preserve-insights-og-google-visibility",
    strategy: "preserve",
    source:
      "public/images/insights/how-to-get-your-business-on-google-and-google-maps/og.jpg",
  },
  {
    id: "preserve-insights-og-landing-vs-website",
    strategy: "preserve",
    source:
      "public/images/insights/landing-page-vs-professional-website/og.jpg",
  },
  {
    id: "preserve-insights-og-pos",
    strategy: "preserve",
    source: "public/images/insights/pos-systems-for-small-businesses/og.jpg",
  },
  {
    id: "preserve-cinematic-poster-en",
    strategy: "preserve",
    source: "public/cinematic/en/intro-poster.jpg",
  },
  {
    id: "preserve-cinematic-poster-es",
    strategy: "preserve",
    source: "public/cinematic/es/intro-mobile-poster.jpg",
  },
];


function sha256(buf) {
  return createHash("sha256").update(buf).digest("hex");
}

function configHash(job, { includeLegacyOfflineMeta = false } = {}) {
  // Processing-only fields. archived/externalBackup are offline metadata and must
  // not invalidate existing optimized outputs when masters move to Drive.
  const payload = {
    strategy: job.strategy,
    source: job.source,
    widths: job.widths ?? null,
    quality: job.quality ?? null,
    preserveAlpha: Boolean(job.preserveAlpha),
  };
  // Legacy manifests hashed archived/externalBackup into configHash. Accept that
  // shape only when verifying historical entries during offline migration.
  if (includeLegacyOfflineMeta) {
    payload.archived = Boolean(job.archived);
    payload.externalBackup = job.externalBackup
      ? {
          provider: job.externalBackup.provider ?? null,
          driveFileId: job.externalBackup.driveFileId ?? null,
          driveParentFolderId: job.externalBackup.driveParentFolderId ?? null,
          expectedSha256: job.externalBackup.expectedSha256 ?? null,
          expectedBytes: job.externalBackup.expectedBytes ?? null,
          restorePath: job.externalBackup.restorePath ?? null,
        }
      : null;
  }
  return sha256(Buffer.from(JSON.stringify(payload)));
}

function configHashMatches(prevHash, job) {
  if (!prevHash) return false;
  if (prevHash === configHash(job)) return true;
  // Historical: configHash included archived:false + externalBackup:null
  if (prevHash === configHash({ ...job, archived: false, externalBackup: null }, { includeLegacyOfflineMeta: true })) {
    return true;
  }
  return false;
}

function formatFromMeta(meta, fallbackExt) {
  const fmt = meta?.format;
  if (fmt) return fmt;
  if (fallbackExt) return fallbackExt.replace(/^\./, "").toLowerCase();
  return "unknown";
}

function publicUrl(absPath) {
  const rel = path.relative(path.join(ROOT, "public"), absPath);
  return `/${rel.split(path.sep).join("/")}`;
}

async function buildOutputRecord(absPath, buf, meta, { format } = {}) {
  return {
    width: meta.width ?? 0,
    height: meta.height ?? 0,
    path: publicUrl(absPath),
    bytes: buf.length,
    sha256: sha256(buf),
    format: format ?? formatFromMeta(meta),
  };
}

/**
 * Verify an on-disk output against a manifest record.
 * Returns null when valid; otherwise a short reason string.
 */
async function verifyOutputRecord(out) {
  if (!out?.path) return "missing path";
  const abs = path.join(ROOT, "public", out.path.replace(/^\//, ""));
  if (!(await fileExists(abs))) return `missing file ${out.path}`;
  const buf = await fs.readFile(abs);
  if (typeof out.bytes === "number" && buf.length !== out.bytes) {
    return `size mismatch ${out.path} (disk ${buf.length} vs manifest ${out.bytes})`;
  }
  if (out.sha256) {
    const hash = sha256(buf);
    if (hash !== out.sha256) {
      return `sha256 mismatch ${out.path} (same-size corruption or unexpected rewrite)`;
    }
  } else {
    return `missing sha256 for ${out.path}`;
  }
  return null;
}

async function outputsIntact(outputs) {
  if (!outputs?.length) return false;
  for (const out of outputs) {
    const err = await verifyOutputRecord(out);
    if (err) return false;
  }
  return true;
}

function slugifyId(input) {
  let s = input
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return s;
}

async function buildPortfolioJobs() {
  const raw = await fs.readFile(REGISTRY_PATH, "utf8");
  const registry = JSON.parse(raw);
  const jobs = [];
  const seen = new Set();

  for (const project of registry.projects ?? []) {
    for (const shot of project.screenshots ?? []) {
      const publicPath = shot.src.startsWith("/") ? shot.src.slice(1) : shot.src;
      if (seen.has(publicPath)) continue;
      seen.add(publicPath);

      const abs = path.join(ROOT, "public", publicPath);
      const source = `public/${publicPath}`;
      const parts = publicPath.split("/");
      const slug = parts[2] ?? "project";
      const stem = path.parse(publicPath).name;
      const id = slugifyId(`portfolio-${slug}-${stem}`);
      const ext = path.extname(publicPath).toLowerCase();

      try {
        await fs.stat(abs);
      } catch {
        throw new Error(`Missing portfolio screenshot for job ${id}: ${source}`);
      }

      // WebP screenshots are already lean display assets → DIRECT.
      // JPG/PNG always GENERATE card+lightbox widths so tiny thumbs (e.g. 100px
      // flagship strip) do not download full 1920px masters. Oversized width
      // targets clamp to intrinsic (no upscale).
      if (ext === ".webp") {
        jobs.push({ id, strategy: "direct", source });
      } else {
        jobs.push({
          id,
          strategy: "generate",
          source,
          widths: [720, 1280],
          quality: 84,
          preserveAlpha: ext === ".png",
        });
      }
    }
  }

  return jobs;
}

async function readManifest() {
  try {
    const raw = await fs.readFile(MANIFEST_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return { version: 2, generatedAt: null, images: {} };
  }
}

async function ensureDir(dir) {
  await fs.mkdir(dir, { recursive: true });
}

async function fileExists(file) {
  try {
    await fs.access(file);
    return true;
  } catch {
    return false;
  }
}

async function processPreserve(job, manifest, sourceBuf, sourceHash, meta) {
  const cfgHash = configHash(job);
  const abs = path.join(ROOT, job.source);
  const prev = manifest.images[job.id];
  const output = await buildOutputRecord(abs, sourceBuf, meta);

  const unchanged =
    prev &&
    prev.strategy === "preserve" &&
    prev.sourceHash === sourceHash &&
    prev.configHash === cfgHash &&
    (await outputsIntact(prev.outputs));

  if (unchanged) {
    return {
      id: job.id,
      status: "skipped",
      strategy: "preserve",
      source: job.source,
      sourceBytes: sourceBuf.length,
      outputs: prev.outputs,
      widths: [output.width],
    };
  }

  const entry = {
    id: job.id,
    strategy: "preserve",
    source: job.source,
    sourceHash,
    configHash: cfgHash,
    sourceBytes: sourceBuf.length,
    intrinsicWidth: meta.width ?? 0,
    intrinsicHeight: meta.height ?? 0,
    quality: null,
    preserveAlpha: Boolean(meta.hasAlpha),
    widths: [output.width],
    outputs: [output],
    updatedAt: new Date().toISOString(),
    note: "Special-purpose asset; not migrated to StaticImage delivery.",
  };
  manifest.images[job.id] = entry;

  return {
    id: job.id,
    status: "processed",
    strategy: "preserve",
    source: job.source,
    sourceBytes: sourceBuf.length,
    outputs: [output],
    widths: [output.width],
  };
}

async function processDirect(job, manifest, sourceBuf, sourceHash, meta) {
  const cfgHash = configHash(job);
  const abs = path.join(ROOT, job.source);
  const prev = manifest.images[job.id];
  const output = await buildOutputRecord(abs, sourceBuf, meta);

  const unchanged =
    prev &&
    prev.strategy === "direct" &&
    prev.sourceHash === sourceHash &&
    prev.configHash === cfgHash &&
    (await outputsIntact(prev.outputs));

  if (unchanged) {
    return {
      id: job.id,
      status: "skipped",
      strategy: "direct",
      source: job.source,
      sourceBytes: sourceBuf.length,
      outputs: prev.outputs,
      widths: [output.width],
    };
  }

  const entry = {
    id: job.id,
    strategy: "direct",
    source: job.source,
    sourceHash,
    configHash: cfgHash,
    sourceBytes: sourceBuf.length,
    intrinsicWidth: meta.width ?? 0,
    intrinsicHeight: meta.height ?? 0,
    quality: null,
    preserveAlpha: Boolean(meta.hasAlpha),
    widths: [output.width],
    outputs: [output],
    updatedAt: new Date().toISOString(),
  };
  manifest.images[job.id] = entry;

  return {
    id: job.id,
    status: "processed",
    strategy: "direct",
    source: job.source,
    sourceBytes: sourceBuf.length,
    outputs: [output],
    widths: [output.width],
  };
}

/**
 * Map requested widths onto the source without upscaling.
 * Oversized targets clamp to intrinsic width (deduped) so lightbox/detail
 * jobs still receive a near-full-resolution variant when 1280 > intrinsic.
 */
function resolveGenerateWidths(requested, intrinsicW) {
  const req = Array.isArray(requested) ? requested : [];
  if (!intrinsicW || intrinsicW < 1) {
    return req.length > 0 ? [...req] : [];
  }
  const resolved = [];
  for (const width of req) {
    const clamped = Math.min(width, intrinsicW);
    if (!resolved.includes(clamped)) resolved.push(clamped);
  }
  if (resolved.length === 0) resolved.push(intrinsicW);
  return resolved.sort((a, b) => a - b);
}

async function processGenerate(job, manifest, sourceBuf, sourceHash, meta) {
  const cfgHash = configHash(job);
  const intrinsicW = meta.width ?? 0;
  const intrinsicH = meta.height ?? 0;
  const effectiveWidths = resolveGenerateWidths(job.widths, intrinsicW);
  const expectedFiles = effectiveWidths.map((w) =>
    path.join(OUT_DIR, `${job.id}@${w}.webp`),
  );
  const prev = manifest.images[job.id];

  const unchanged =
    prev &&
    prev.strategy === "generate" &&
    prev.sourceHash === sourceHash &&
    prev.configHash === cfgHash &&
    JSON.stringify(prev.widths) === JSON.stringify(effectiveWidths) &&
    (await outputsIntact(prev.outputs));

  if (unchanged) {
    return {
      id: job.id,
      status: "skipped",
      strategy: "generate",
      source: job.source,
      sourceBytes: sourceBuf.length,
      outputs: prev.outputs,
      widths: effectiveWidths,
    };
  }

  await ensureDir(OUT_DIR);
  const outputs = [];

  for (const width of effectiveWidths) {
    const outFile = path.join(OUT_DIR, `${job.id}@${width}.webp`);
    let pipeline = sharp(sourceBuf)
      .rotate()
      .resize({
        width,
        fit: "inside",
        withoutEnlargement: true,
      });

    pipeline = job.preserveAlpha
      ? pipeline.webp({ quality: job.quality, alphaQuality: 100 })
      : pipeline.webp({ quality: job.quality });

    const outBuf = await pipeline.toBuffer();
    await fs.writeFile(outFile, outBuf);
    const outMeta = await sharp(outBuf).metadata();
    outputs.push(
      await buildOutputRecord(outFile, outBuf, outMeta, { format: "webp" }),
    );
  }

  const keep = new Set(expectedFiles.map((f) => path.basename(f)));
  const existing = await fs.readdir(OUT_DIR).catch(() => []);
  for (const name of existing) {
    if (name.startsWith(`${job.id}@`) && name.endsWith(".webp") && !keep.has(name)) {
      await fs.unlink(path.join(OUT_DIR, name));
    }
  }

  const entry = {
    id: job.id,
    strategy: "generate",
    source: job.source,
    sourceHash,
    configHash: cfgHash,
    sourceBytes: sourceBuf.length,
    intrinsicWidth: intrinsicW,
    intrinsicHeight: intrinsicH,
    quality: job.quality,
    preserveAlpha: Boolean(job.preserveAlpha),
    widths: effectiveWidths,
    outputs,
    updatedAt: new Date().toISOString(),
  };
  manifest.images[job.id] = entry;

  return {
    id: job.id,
    status: "processed",
    strategy: "generate",
    source: job.source,
    sourceBytes: sourceBuf.length,
    outputs,
    widths: effectiveWidths,
  };
}

async function processJob(job, manifest) {
  const sourceAbs = path.join(ROOT, job.source);
  const sourcePresent = await fileExists(sourceAbs);
  const prev = manifest.images[job.id];
  const cfgHash = configHash(job);

  if (!sourcePresent) {
    if (job.archived && job.strategy === "generate" && prev) {
      if (!configHashMatches(prev.configHash, job)) {
        throw new Error(
          `Offline archived job "${job.id}" has a config-hash mismatch. ` +
            `Restore the original master from Drive before regenerating ` +
            `(restorePath=${job.externalBackup?.restorePath ?? job.source}). ` +
            `Never regenerate from a lossy optimized derivative.`,
        );
      }
      if (await outputsIntact(prev.outputs)) {
        // Normalize metadata after external migration without touching pixels.
        prev.configHash = cfgHash;
        prev.archived = true;
        if (job.externalBackup) prev.externalBackup = { ...job.externalBackup };
        prev.updatedAt = new Date().toISOString();
        manifest.images[job.id] = prev;
        return {
          id: job.id,
          status: "skipped",
          strategy: job.strategy,
          source: job.source,
          sourceBytes: prev.sourceBytes ?? 0,
          outputs: prev.outputs,
          widths: prev.widths ?? [],
        };
      }
      throw new Error(
        `Offline archived job "${job.id}" has missing/corrupt outputs ` +
          `(size or SHA-256 mismatch). Restore the original master from Drive ` +
          `and re-run optimization. Do not regenerate from lossy derivatives.`,
      );
    }
    throw new Error(`Missing source for ${job.id}: ${job.source}`);
  }

  const sourceBuf = await fs.readFile(sourceAbs);
  const sourceHash = sha256(sourceBuf);

  if (
    job.externalBackup?.expectedSha256 &&
    sourceHash !== job.externalBackup.expectedSha256
  ) {
    throw new Error(
      `Source SHA-256 mismatch for ${job.id}: expected ` +
        `${job.externalBackup.expectedSha256}, got ${sourceHash}`,
    );
  }
  if (
    typeof job.externalBackup?.expectedBytes === "number" &&
    sourceBuf.length !== job.externalBackup.expectedBytes
  ) {
    throw new Error(
      `Source byte-length mismatch for ${job.id}: expected ` +
        `${job.externalBackup.expectedBytes}, got ${sourceBuf.length}`,
    );
  }

  const meta = await sharp(sourceBuf).metadata();

  if (job.strategy === "direct") {
    return processDirect(job, manifest, sourceBuf, sourceHash, meta);
  }
  if (job.strategy === "generate") {
    return processGenerate(job, manifest, sourceBuf, sourceHash, meta);
  }
  if (job.strategy === "preserve") {
    return processPreserve(job, manifest, sourceBuf, sourceHash, meta);
  }
  throw new Error(`Unknown strategy for ${job.id}: ${job.strategy}`);
}

function formatKb(bytes) {
  return `${(bytes / 1024).toFixed(1)} KB`;
}

async function validateManifest(manifest, jobs) {
  const errors = [];
  const jobIds = new Set(jobs.map((j) => j.id));
  for (const [id, entry] of Object.entries(manifest.images)) {
    if (!jobIds.has(id)) continue;
    if (entry.strategy === "preserve") {
      const abs = path.join(ROOT, entry.source);
      if (!(await fileExists(abs))) {
        errors.push(`Missing preserve source for ${id}: ${entry.source}`);
      }
    }
    for (const out of entry.outputs ?? []) {
      const reason = await verifyOutputRecord(out);
      if (reason) {
        errors.push(`${id}: ${reason}`);
      }
    }
  }
  return errors;
}

async function writeDocs() {
  await ensureDir(path.dirname(DOCS_PATH));
  const body = `# Image optimization workflow (CoreVia)

## Strategies

| Strategy | When to use |
|---|---|
| \`direct\` | Existing WebP/JPG already near display size and lean enough — no recompress, no duplicate file. |
| \`generate\` | Needs resize/compress; set lean \`widths\` from real CSS sizes × DPR (usually 1–3 widths). |
| \`preserve\` | Favicons, Open Graph/social share, cinematic posters, or branding masters that must stay unchanged. |

## Add a new image

1. Place the master under \`public/images/...\` (keep local until a verified external backup is authorized).
2. Register it:
   - Marketing/insights/brand: add a job to \`MANUAL_JOBS\` in \`scripts/optimize-images.mjs\`.
   - Portfolio screenshots: add the file to \`lib/portfolio/registry.data.json\` (jobs are derived with documented heuristics).
3. Run \`npm run images:optimize\`.
4. Render with \`SiteImage\` / \`StaticImage\` from \`@/components/shared/site-image\` so delivery bypasses \`/_next/image\`.
5. Re-run \`npm run images:optimize\` and confirm unchanged jobs report \`skipped\`.
6. Commit masters (if new), generated \`public/images/optimized/*\` (if any), and \`image-manifest.json\`.

## Portfolio heuristics

- Existing \`.webp\` → \`direct\` (already lean display assets)
- \`.jpg\` / \`.png\` screenshots → \`generate\` widths \`[720, 1280]\` (card + lightbox), quality 84
- Requested widths larger than the source clamp to intrinsic (no upscale), e.g. 1024px masters → \`[720, 1024]\`
- Mid-size JPGs are not kept as \`direct\` when also used as tiny thumbs (flagship/gallery strips)

## Rules

- Do not upscale.
- Prefer \`direct\` when an existing WebP is already small and near display size.
- Generate multiple widths only when transfer savings justify storage.
- Preserve alpha for logos and transparent marketing art.
- Keep OG/favicon/cinematic assets as \`preserve\` unless explicitly approved for conversion.
- Orphan cleanup only deletes \`public/images/optimized/*.webp\` owned by this pipeline.
- Preview cleanup with \`npm run images:optimize -- --dry-run\`.
- Do **not** regenerate the full library on every Vercel build — run locally/CI when sources change.
- Every output records \`sha256\` + \`bytes\` + dimensions + format. Validation detects same-size corruption.
- Never regenerate from a lossy derivative when the original master is externally archived and unavailable.
- Offline masters are listed in \`image-external-masters.json\` (\`archived\` + Drive file IDs). Optimize skips intact outputs without contacting Drive.
- Restore a master from Drive to \`externalBackup.restorePath\`, verify SHA-256, then re-run optimize if regeneration is required.

## Verify static delivery

Production HTML for migrated pages should reference \`/images/...\` or \`/images/optimized/...\` directly (or \`unoptimized\` single-file paths), not \`/_next/image?url=...\` for those assets.

## Standards

See \`docs/corevia/\` for the full infrastructure optimization, lifecycle, and Drive backup standards.
`;
  await fs.writeFile(DOCS_PATH, body, "utf8");
}

async function cleanupOptimizedOrphans(jobs, manifest, { dryRun }) {
  if (!(await fileExists(OUT_DIR))) {
    return { removed: [], wouldRemove: [] };
  }

  const existing = await fs.readdir(OUT_DIR);
  const allowed = new Set();
  for (const job of jobs) {
    if (job.strategy !== "generate") continue;
    const entry = manifest.images[job.id];
    for (const o of entry?.outputs ?? []) {
      allowed.add(path.basename(o.path));
    }
  }

  const removed = [];
  const wouldRemove = [];
  for (const name of existing) {
    if (!name.endsWith(".webp")) continue;
    const id = name.split("@")[0];
    const job = jobs.find((j) => j.id === id);
    if (!job || job.strategy !== "generate" || !allowed.has(name)) {
      if (dryRun) {
        wouldRemove.push(name);
      } else {
        await fs.unlink(path.join(OUT_DIR, name));
        removed.push(name);
      }
    }
  }
  return { removed, wouldRemove };
}

async function runSelfTest() {
  const tmpSource = path.join(ROOT, "public", "images", "_selftest-source.png");
  await ensureDir(path.dirname(tmpSource));
  await sharp({
    create: {
      width: 120,
      height: 80,
      channels: 4,
      background: { r: 0, g: 174, b: 239, alpha: 1 },
    },
  })
    .png()
    .toFile(tmpSource);

  const buf1 = await fs.readFile(tmpSource);
  const hash1 = sha256(buf1);
  const out1 = path.join(OUT_DIR, "selftest-temp@120.webp");
  await ensureDir(OUT_DIR);
  const outBuf = await sharp(buf1).webp({ quality: 80 }).toBuffer();
  await fs.writeFile(out1, outBuf);
  const exists1 = await fileExists(out1);
  const record = await buildOutputRecord(
    out1,
    outBuf,
    await sharp(outBuf).metadata(),
    { format: "webp" },
  );

  // Same-size corruption: flip one byte without changing length.
  const corrupt = Buffer.from(outBuf);
  corrupt[Math.min(32, corrupt.length - 1)] ^= 0xff;
  if (corrupt.length !== outBuf.length) {
    throw new Error("Self-test setup failed: corruption changed length");
  }
  await fs.writeFile(out1, corrupt);
  const sameSizeReason = await verifyOutputRecord(record);
  if (!sameSizeReason || !sameSizeReason.includes("sha256 mismatch")) {
    throw new Error(
      `Self-test failed: expected sha256 mismatch for same-size corruption, got: ${sameSizeReason}`,
    );
  }

  await sharp(buf1).tint("#00aeef").png().toFile(tmpSource);
  const buf2 = await fs.readFile(tmpSource);
  const hash2 = sha256(buf2);
  await sharp(buf2).webp({ quality: 80 }).toFile(out1);

  await fs.unlink(tmpSource);
  await fs.unlink(out1);

  if (!exists1 || hash1 === hash2) {
    throw new Error("Self-test failed: expected hash change and output creation");
  }
  console.log(
    "Self-test OK: fixture created, same-size corruption detected via SHA-256, cleaned up.",
  );
}

async function main() {
  const args = new Set(process.argv.slice(2));
  const dryRun = args.has("--dry-run");
  const portfolioJobs = await buildPortfolioJobs();

  // Manual jobs win on id collision (should not happen).
  const byId = new Map();
  for (const job of portfolioJobs) byId.set(job.id, job);
  for (const job of MANUAL_JOBS) byId.set(job.id, job);
  const overlays = await loadExternalMasterOverlays();
  const JOBS = [...byId.values()].map((job) =>
    applyExternalMasterOverlay(job, overlays),
  );

  const duplicateSources = new Map();
  for (const job of JOBS) {
    if (job.strategy === "preserve") continue;
    const list = duplicateSources.get(job.source) ?? [];
    list.push(job.id);
    duplicateSources.set(job.source, list);
  }

  const manifest = await readManifest();
  const results = [];

  const jobIds = new Set(JOBS.map((j) => j.id));
  for (const id of Object.keys(manifest.images)) {
    if (!jobIds.has(id)) {
      delete manifest.images[id];
    }
  }

  for (const job of JOBS) {
    results.push(await processJob(job, manifest));
  }

  const cleanup = await cleanupOptimizedOrphans(JOBS, manifest, { dryRun });
  if (dryRun && cleanup.wouldRemove.length) {
    console.log("\nDry-run orphan cleanup (no deletes):");
    for (const name of cleanup.wouldRemove) console.log(`  would remove ${name}`);
  } else if (cleanup.removed.length) {
    console.log("\nOrphan cleanup:");
    for (const name of cleanup.removed) console.log(`  removed ${name}`);
  }

  if (!dryRun) {
    manifest.version = 3;
    manifest.generatedAt = new Date().toISOString();
    manifest.integrity = {
      outputSha256: true,
      sameSizeCorruptionDetection: true,
    };
    manifest.registry = JOBS.map((j) => ({
      id: j.id,
      strategy: j.strategy,
      source: j.source,
      archived: Boolean(j.archived),
    }));
    await fs.writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
    await writeDocs();
  }

  const errors = await validateManifest(manifest, JOBS);
  if (errors.length) {
    console.error("Validation errors:\n" + errors.join("\n"));
    process.exit(1);
  }

  console.log("\nSharp image optimization report\n");
  let sourceTotal = 0;
  let outTotal = 0;
  const byStrategy = { direct: 0, generate: 0, preserve: 0 };
  for (const r of results) {
    const outBytes = (r.outputs ?? []).reduce((sum, o) => sum + o.bytes, 0);
    sourceTotal += r.sourceBytes;
    outTotal += outBytes;
    byStrategy[r.strategy] = (byStrategy[r.strategy] ?? 0) + 1;
    if (args.has("--verbose") || r.status === "processed") {
      console.log(
        `${r.status.toUpperCase()}  ${r.id} [${r.strategy}]\n` +
          `  source: ${r.source} (${formatKb(r.sourceBytes)})\n` +
          `  widths: ${r.widths.join(", ")}\n` +
          `  outputs: ${formatKb(outBytes)} across ${r.outputs.length} file(s)`,
      );
    }
  }

  const generatedBytes = results
    .filter((r) => r.strategy === "generate")
    .reduce(
      (sum, r) => sum + (r.outputs ?? []).reduce((s, o) => s + o.bytes, 0),
      0,
    );

  console.log(
    `\nStrategy counts: direct=${byStrategy.direct} generate=${byStrategy.generate} preserve=${byStrategy.preserve}`,
  );
  console.log(
    `Totals: sources ${formatKb(sourceTotal)} → tracked outputs ${formatKb(outTotal)}`,
  );
  console.log(`Generated WebP storage (generate strategy): ${formatKb(generatedBytes)}`);
  console.log(
    `Done. processed=${results.filter((r) => r.status === "processed").length} ` +
      `skipped=${results.filter((r) => r.status === "skipped").length}` +
      (dryRun ? " (dry-run: manifest not written)" : ""),
  );

  if (args.has("--self-test")) {
    await runSelfTest();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
