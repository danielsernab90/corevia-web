# CoreVia Google Drive Backup Standard

**Version:** 1.1  
**Companion:** [COREVIA_INFRASTRUCTURE_OPTIMIZATION_STANDARD.md](./COREVIA_INFRASTRUCTURE_OPTIMIZATION_STANDARD.md)

**CoreVia Software live tree (verified Phase 6E/6F):** project folder `CoreVia Software` (`1S2gYkSkjP7lb-w8G5A7YTqP6vsbSDZ2z`) → `Original Image Masters` (`1MypEI8ycBfTYlACJWIxL_UEzNoO5Hu0n`) with Branding / Portfolio / Insights / Photography / Screenshots / Other; `BACKUP_MANIFEST.json` (`1B8UsNMsplqtFRlHBkegiMBz9cg4vrsOY`). Local snapshot: `docs/corevia/BACKUP_MANIFEST.snapshot.json`. Sharp overlays: `image-external-masters.json`.

---

## Purpose

Define how CoreVia projects store **private** original image masters outside application repositories, with integrity verification suitable for safe local removal.

---

## Authorized account and root

| Field | Value |
|---|---|
| Google account | `coreviasoftware1@gmail.com` |
| Root folder title | `COREVIA PROJECT ASSETS` |
| Root folder ID | `1i0u1WUhhl5CcSrJky3eoj_zw0ayU2rmA` |

All project backups for this program live under this root unless a future written standard relocates them.

**Privacy:** Folders and files must remain private to the authorized account (and explicitly approved collaborators). Never set “anyone with the link” for masters. Never publish masters to the marketing site from Drive.

---

## Standard folder structure

```
COREVIA PROJECT ASSETS/
  [PROJECT NAME]/
    Original Image Masters/
      Branding/
      Portraits/
      Media/
      Screenshots/
      Products/
      Ornaments/
      Other/
    BACKUP_MANIFEST.json
```

**Rules:**

- Reuse the project folder if it already exists.
- Create **only** category folders required by that project.
- Preserve original filenames and formats (PNG/JPEG/WebP/etc.).
- Do not convert uploads to Google Docs/Sheets types — upload as binary blobs (`disableConversionToGoogleType` / equivalent).

---

## Authorization and privacy

Before uploading:

1. Confirm the asset is appropriate for the CoreVia Software Drive account.
2. Clinical, personal, client-confidential, or otherwise sensitive assets require **explicit authorization**.
3. **Public website availability alone does not authorize** retaining an original master in this account.
4. If authorization is unclear → classify **REVIEW**, keep local, do not upload, do not delete.

---

## MCP connection verification

Before any migration batch:

1. Confirm CoreVia Google Drive MCP tools respond (search / metadata / create).
2. Confirm the authenticated identity matches the authorized account (owner on root or project folder).
3. Confirm destination parent IDs resolve and are private.
4. Confirm write capability on the target folder (`canAddChildren` / equivalent).
5. Abort if the wrong account, shared public folder, or missing permissions are detected.

---

## Per-asset backup procedure (mandatory)

For **each** file:

1. Record original repository path, filename, size, dimensions, format, SHA-256.
2. Audit dependencies (code, CSS, tests, SEO, manifests, docs, dynamic paths).
3. Confirm production does not require the original binary path (replacements exist).
4. Search the destination folder for the same filename (exact parent + title).
5. If a candidate exists: independently download it; compare SHA-256.
   - Same hash → reuse; do not upload a duplicate.
   - Different hash → **conflict**; do not overwrite; report and stop for that asset.
6. Otherwise upload the original bytes (base64/binary API) with correct MIME type and no Google conversion.
7. Verify remote `fileSize` matches local bytes.
8. Independently download the uploaded file (separate MCP download call).
9. Verify downloaded SHA-256 and byte-for-byte equality with the local original.
10. Verify the image opens (decoder / Pillow / Sharp metadata).
11. Append/update `BACKUP_MANIFEST.json` and lightweight in-repo restoration metadata (IDs + hashes only — no binary payloads).
12. Confirm restoration instructions are accurate.
13. Only then remove the local original (if authorized for EXTERNAL BACKUP).

**Never delete** based solely on upload acknowledgment, filename, or size.

---

## Duplicate prevention

- Search by exact parent folder + filename before create.
- Compare content hashes via independent downloads.
- Do not create duplicate category folders with the same purpose.
- Do not overwrite an existing Drive file that has different content.
- Report naming/checksum conflicts; leave local file in place.

---

## BACKUP_MANIFEST.json

Maintain one manifest per project folder. Preserve prior entries when updating.

Suggested fields per entry:

| Field | Purpose |
|---|---|
| `originalFilename` | Preserved name |
| `originalRelativePath` | Repo path for accurate restore |
| `localRestorePath` | Preferred staging path for Sharp restore |
| `category` | Branding / Media / … |
| `googleDriveFileId` | File ID |
| `googleDriveParentFolderId` | Category folder ID |
| `googleDriveFolderPath` | Human-readable path |
| `fileSizeBytes` | Size |
| `sha256` | Content hash |
| `mimeType` / dimensions / format | Identification |
| `verifiedAt` | Integrity timestamp |
| `integrityVerification` | Size / SHA / byte / open results |
| `restoration.procedure` | Exact steps |
| `restoration.sharpJobId` | Related job if any |
| `restoration.localDeletionStatus` | Local state |
| `notes` | Privacy / batch / phase notes |

Update the Drive manifest via revision upload after each successful batch. Keep an in-repo catalog for **Sharp generation sources** (IDs + hashes only).

---

## `externalBackup` configuration (application)

Reusable shape for optimizer jobs:

```js
externalBackup: {
  provider: "google-drive",
  driveFileId: "<id>",
  driveParentFolderId: "<folderId>",
  expectedSha256: "<hex>",
  expectedBytes: 12345,
  restorePath: "assets/image-masters/.../file.ext",
  originalRepositoryPath: "public/images/.../file.ext",
}
```

Application requirements:

- Build without the master when valid optimized outputs exist.
- Operate without Google Drive credentials in CI/Vercel.
- Never fetch private masters during production builds.
- Fail clearly when outputs are missing, size-corrupt, or config-incompatible while offline.
- Never silently regenerate from a lossy derivative.

---

## OAuth and credential security

- Use the existing MCP / OAuth integration; do not embed refresh tokens in the repository.
- Never commit `.env` Drive secrets, service-account keys, or downloaded master binaries unless explicitly authorized for a temporary restore (prefer not to commit restores).
- Documentation must not include base64 image contents.

---

## Failure handling

| Failure | Action |
|---|---|
| MCP auth error | Stop; re-authenticate; do not delete locals |
| Upload size mismatch | Delete/ignore bad remote; retry; keep local |
| Download hash mismatch | Treat backup as failed; keep local; investigate |
| Filename exists, different hash | Conflict report; keep both until resolved |
| Missing production replacement | Do not remove local |
| Privacy REVIEW flag | Do not upload |

If a batch fails mid-way: stop further removals; restore any incorrectly removed files from verified backups; re-run QA.

---

## Restoration procedure (development)

1. `download_file_content` for the Drive file ID.
2. Decode to `localRestorePath`.
3. Verify SHA-256 == catalog/`expectedSha256`.
4. Run `images:optimize` (or project equivalent) if outputs must be regenerated.
5. Re-verify UI and tests.
6. Remove restored binary when policy requires Drive-only masters.

---

## Relationship to storage accounting

Bytes added to Drive are **external relocation**, not application savings. Report Drive growth separately from public/repo reductions. See the master standard’s nine metric categories.
