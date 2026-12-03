# CoreVia Software — Phase 6D / 6E results

**Status:** Complete for authorized Batch A + high-confidence 6D deletions.  
**Infrastructure Cursor rule:** still inactive (await Phase 6G).

## Google Drive hierarchy (private)

| Folder | ID |
|---|---|
| Root `COREVIA PROJECT ASSETS` | `1i0u1WUhhl5CcSrJky3eoj_zw0ayU2rmA` |
| `CoreVia Software` | `1S2gYkSkjP7lb-w8G5A7YTqP6vsbSDZ2z` |
| `Original Image Masters` | `1MypEI8ycBfTYlACJWIxL_UEzNoO5Hu0n` |
| `Branding` | `1ET52ALGLx1YJSNJl3RjMcAGixwyOkBso` |
| `Portfolio` | `1P8f9Q5FqOAm6zZxv3iUGPd65qq60BbfR` |
| `Insights` | `13NcwEqbTNV1d7Tf0mbhzq38H11KjKIMM` |
| `Photography` | `1MGKT-0hoofWGF9KT1EdhRcTkuuZmmjeQ` |
| `Screenshots` | `1kGelyuTSryWgI-myKLJDIu7P6PpKbik8` |
| `Other` | `1J1L2ZZ4fB3kGNM4cbUPMWtclyB66hODo` |
| `BACKUP_MANIFEST.json` | `1B8UsNMsplqtFRlHBkegiMBz9cg4vrsOY` |

Account: `coreviasoftware1@gmail.com`. Permissions: owner-only (PRIVATE).

## Local catalogs

- `image-external-masters.json` — Sharp offline overlays (22 GENERATE jobs)
- `docs/corevia/BACKUP_MANIFEST.snapshot.json` — local snapshot of Drive manifest

## Restoration

1. Download the Drive file ID from `image-external-masters.json` / backup manifest.
2. Place bytes at `externalBackup.restorePath`.
3. Confirm SHA-256 == `expectedSha256`.
4. Run `npm run images:optimize`.
5. Optionally remove the local master again after outputs validate.

Production builds and runtime never contact Google Drive.

## Storage accounting (exact)

| Metric | Before (B) | After (B) | Delta (B) |
|---|---:|---:|---:|
| public/images | 58588723 | 36965814 | -21622909 |
| public/images/optimized | 8473190 | 8473190 | 0 |
| public/logos | 4134102 | 478833 | -3655269 |
| public/cinematic | 13845031 | 13845031 | 0 |
| public image-like (all) | 63244101 | 37901390 | -25342711 |

## Phase 6D permanent deletions

Total: **713,209 B** (7 files). Not uploaded to Drive.


## Phase 6E external backups

Total verified: **24,629,502 B** (26 files). Local masters removed. Sharp offline overlays: 22 jobs.


All verification flags true for every entry (upload size, independent download, SHA-256, byte-for-byte, image open, private owner-only).

