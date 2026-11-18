# Unified Storage & Recovery System (USRS) — Architecture Specification

**StudyDesk Product Evolution initiative — Stage 4 (Design) deliverable**
Date: 2026-11-18 (first draft 2026-11-17; decisions recorded 2026-11-18)
Status: **DECISIONS RECORDED — D1–D9 ruled on by the product owner (§12);
the architecture itself and milestone M1 are still awaiting review. No
implementation has started.**
Primary brief: `StudyDesk.docx` §8–§12. Baseline: `architecture-baseline.md`. Research inputs:
`research/competitor-and-student-needs.md`, `research/storage-providers-and-costs.md`.

*Shorthand used below:* **research §x** = `competitor-and-student-needs.md`;
**provider research §x** = `storage-providers-and-costs.md`; **[V]** = verified
by reading the cited StudyDesk code (baseline).

---

## 0. Purpose and scope

USRS is a **provider-independent storage and recovery layer** that manages where
student files live, how they are synchronized, how they are protected, and how
they are recovered (brief §8).

**In scope:** study-material files (the attachment bytes that today never leave
the device), their replicas, lifecycle, transfer, versioning, trash, and the
storage dashboard; automated structured-data backups.

**Out of scope (unchanged):** the existing structured-data sync of the ten
collections (stays on `study_records` + outbox exactly as verified in the
baseline §4); the manual ZIP export/import (stays, preserved as the portability
and disaster-recovery floor per the product owner's direction); authentication.

### Guiding invariants (from brief §17 and the verified baseline)

1. **Offline-first**: every USRS operation starts and finishes locally. No
   student action blocks on the network.
2. **Local cache removal never deletes the remote original** (brief §8.1/§9.2 —
   restated because it is the single most dangerous failure mode).
3. **Sync ≠ backup**: a deletion propagated to all devices must not destroy
   recovery copies (brief §8.1, §10).
4. **Never claim backup success without verification** (brief §9.3/§17).
5. **No silent data loss**: conflicts preserve versions; interrupted transfers
   resume; unsynchronized data is never discarded.
6. **Owner-scoped access everywhere**: RLS on any new cloud object; private
   buckets; short-lived signed URLs.
7. **ZIP archive v1 remains importable/exportable** — compatibility anchor.

## 1. Data model

### 1.1 Logical files are independent of physical copies (brief §9)

```
LogicalFile {
  fileId: uuid            // stable identity, owner-scoped
  name, mimeKind, size    // user-facing metadata
  contentHash: sha256     // identity of the *content*, not the file
  ownerUserId             // = auth.uid(), enforced by RLS
  links: { subjectId?, folderId?, noteIds? }   // integration with academic model
  lifecycleState: FileLifecycleState
  createdAt, updatedAt, trashedAt?, purgedAt?
}

Replica {
  fileId
  location: 'local-idb' | 'studydesk-cloud' | 'google-drive' | 'onedrive'
  remoteRef: string       // provider-specific object path / file id
  size, checksum: sha256  // verified content identity
  status: 'present' | 'stale' | 'missing' | 'uploading' | 'downloading' | 'error'
  lastVerifiedAt          // set only after a successful checksum check
}

FileVersion {             // cloud-side recovery chain (studydesk-cloud only)
  fileId, versionId, contentHash, size, createdAt, origin: 'auto'|'manual'
}
```

Rules [V→design]:
- One logical file **may** have replicas in several locations; they are rows in
  a replica set, never separate user-visible files.
- `contentHash` (SHA-256) is the dedupe and integrity key: re-uploading
  identical content is a no-op; a changed hash creates a new version, not an
  in-place overwrite.
- Local bytes continue to live in the existing per-profile IndexedDB store,
  keyed by `blobId` (= `fileId`), **unchanged mechanics** (baseline §3); what
  changes is that metadata gains a replica set.

### 1.2 Where the model lives

| Concern | Storage | Why |
|---|---|---|
| File/replica metadata | `localStorage` envelope v3 of `studydesk.materials` (migration from v1) | Metadata is small; joins the existing profile namespace, sync, and backup paths [V] |
| Local bytes | existing IndexedDB blob store (per profile) | unchanged [V] |
| Cloud registry + versions | new RLS-protected tables `usrs_files`, `usrs_replicas`, `usrs_file_versions` (owner = `auth.uid()`) | owner-scoped, queryable, survives device loss |
| File bytes (cloud) | Supabase Storage bucket `usrs-files/<userId>/<fileId>/<contentHash>` — **private**, path-addressed by content hash | dedupe, immutable objects, safe resume |
| Transfer queue | **IndexedDB** (new `usrs-queue` store), not localStorage | queue entries carry large state and must survive eviction-resistant storage; localStorage is quota-hostile [V baseline §6.7] |

## 2. Storage provider interface

```ts
interface StorageProvider {
  readonly id: 'studydesk-cloud' | 'google-drive' | 'onedrive';
  readonly capabilities: {
    maxFileSizeBytes: number;
    resumableUpload: boolean;      // can resume after interruption
    serverSideVersioning: boolean; // provider keeps old versions
    trashWindowDays: number | null;// provider-native soft-delete, if any
    checksumVerify: 'sha256' | 'md5' | 'none';
  };
  put(ref: RemoteRef, bytes: Blob, opts: { onProgress?, signal? }): Promise<PutResult>;
  get(ref: RemoteRef, opts?: { signal? }): Promise<Blob>;
  softDelete?(ref: RemoteRef): Promise<void>;   // provider trash if available
  purge(ref: RemoteRef): Promise<void>;
  exists(ref: RemoteRef): Promise<boolean>;
  verify(ref: RemoteRef, expectedSha256: string): Promise<boolean>;
  quota(): Promise<{ usedBytes: number; totalBytes: number | null }>;
}
```

- **Adapters (Phase plan):** `SupabaseStorageAdapter` first (StudyDesk-managed);
  `GoogleDriveAdapter`, `OneDriveAdapter` later (bring-your-own). The interface
  is the contract — adding a provider must not touch UI or sync code (brief §8.1).
- **Local is not a provider**: IndexedDB is the cache layer beneath the policy
  manager; it has no `put`-to-cloud semantics.
- The **policy manager**, not the UI, decides which provider fulfils a request;
  the UI expresses intent ("open", "pin", "make available offline", "delete").

## 3. Smart storage policy (brief §8.1 — approved decision)

Default policy, evaluated per file in priority order:

1. **Pinned files**: always keep a local replica; never evict.
2. **Recently used** (opened/edited within N days): keep local replica.
3. **Small files** (≤ threshold): cache locally opportunistically.
4. **Large/unused files**: cloud-only; download on demand and offer pinning.
5. Eviction (automatic, only when local quota pressure exists): evict
   **unpinned** replicas by least-recent-use — **local rows only**, remote rows
   are untouched (invariant §0.2).
6. Students can always override per file (pin / unpin / keep-cloud-only) and
   globally (auto-download small materials).

Every state change is visible in the storage dashboard; nothing is evicted or
downloaded silently without a status entry.

## 4. File lifecycle (brief §9.1 — approved decision)

```
created → staged → uploadPending → uploading → uploaded → verified → available
available → (cached | cloud-only)  … → trashed → (restored | purged)
any state on error → error (retryable) → previous state
```

- `uploaded` ≠ `verified`: a replica becomes `available` **only after** the
  checksum check succeeds (`verify`), satisfying invariant §0.4.
- Local availability and remote availability are tracked **independently**
  per replica (brief §9.1).
- `trashed` (recoverable, 30-day window → §6) vs `purged` (permanent) are
  distinct; purge requires the delete-from-every-replica operation and an
  explicit confirmation for non-empty selections.

## 5. File operations semantics (brief §9.2 — approved decision)

| Operation | Effect on local replica | Effect on cloud replica | Effect on versions/trash |
|---|---|---|---|
| Remove local download | delete bytes, keep metadata row | **untouched** | untouched |
| Clear local cache | same, bulk | **untouched** | untouched |
| Delete from StudyDesk (trash) | keep bytes until window ends (so offline trash works) | soft-delete/flag | enters 30-day recovery window |
| Archive material | metadata flag; local replica kept if pinned | unchanged | unchanged |
| Restore deleted | re-materialise if needed | un-delete/flag | leaves recovery window |
| Permanently delete | delete bytes + rows | purge object | purge versions; **irreversible, confirmed** |

## 6. Backup, versioning & recovery (brief §8.1/§11 — approved decisions + proposals)

**Approved by the product owner (brief §8.1):** automatic cloud backups;
historical file versions; recoverable deletion; manual export; manual restore;
full workspace recovery; sync separated from backup.

**Proposed mechanics (for approval):**

1. **File versions**: on upload, if `contentHash` differs from the latest
   version, insert a `usrs_file_versions` row and store the object under its
   hash-path; old versions remain recoverable until retention limits.
   Versioning overhead is bounded twice over: **keep the last K=3 versions per
   file** *and* **cap version bytes per file at 2× its current size**, whichever
   binds first (revised from K=5 after the cost model — see §15). Rationale:
   binary study materials are revised rarely, and Obsidian's best-documented
   failure is quota exhaustion caused by history the user never asked for
   (research §1.6, §3.6).
2. **Trash window**: 30 days (brief §11 proposal). Trash is enforced **server
   side** (purge job) so a malicious/buggy client cannot bypass it; client
   shows countdown.
3. **Structured-data snapshots**: daily snapshot of the ten collections +
   materials metadata into a new RLS table `usrs_backups` (owner-scoped,
   content = JSON envelope set + schema version + checksum), gzip-compressed,
   **7 daily + 4 weekly**, trimmed oldest-first, **global budget 200 MB**.
   Restore = download snapshot → run the existing validated import path (reuse
   `parseArchive` semantics; backup.ts stays authoritative for merge rules).
   *D2 resolved (recommendation): Supabase, because a typical snapshot is
   5–15 MB compressed (cost model) and this budget fits beside the live
   allowance inside the 1 GB free bucket. **Honesty constraint:** snapshots in
   the same Supabase project are not an independent backup — they protect
   against device loss and user error, not against losing the project. The
   dashboard must say exactly that until D3 lands.*
4. **Independent backup destination** (brief §11): *D3 resolved
   (recommendation): Cloudflare R2, added in P5*, because it is independent of
   the Supabase project, costs $0 up to 10 GB stored with no egress charge, and
   can double as quota overflow (provider research §2, §8). BYO Drive/OneDrive
   mirrors remain a later, user-chosen option — they are not independent of the
   student's own account, which universities can and do cap (research §1.12).
   Until P5 ships, the manual ZIP export is the only genuinely independent
   copy, and the UI must present it as such.
5. **Manual export**: unchanged ZIP v1 (preserved), extended with the USRS
   metadata block (replica sets, versions) in a backward-compatible way —
   archives produced by the new build must still import into older builds.

**Recovery priority order** (documented student-visible promise): 1) live sync
state, 2) file versions/trash, 3) daily snapshots, 4) manual ZIP. The dashboard
reports which layers are verified (last successful checksum verification per
layer) — never an unverified "backed up ✓".

## 7. Transfer pipeline (brief §10 requirements)

- **Separate from structured-data sync**: file transfer has its own durable
  queue (`usrs-queue` in IndexedDB) with records
  `{ kind: 'upload'|'download'|'verify'|'purge', fileId, replica, attempt, nextAttemptAt, signal? }`.
- **Durable + retryable**: queue survives reload; exponential backoff; explicit
  online/offline awareness (queue drains on `online`, matching the existing
  outbox pattern [V]).
- **Idempotent**: operations keyed by `(fileId, contentHash, location)`;
  re-running a completed upload is a no-op (hash-path storage makes this true
  server-side too).
- **Interrupted uploads**: resume where the provider supports it (Supabase
  TUS-style resumable; Drive/OneDrive upload sessions — capability table in
  the research report); otherwise restart from 0 with the same idempotency key.
- **Checksum verification** after every upload and download before the replica
  status may leave `uploading`/`downloading` (invariant §0.4).
- **Concurrency & multi-tab**: single-writer per file via the Web Locks API
  (tabs already share state through `storage` events [V]); queue is
  crash-safe by design (attempt bookkeeping in the queue record).
- **Status surfaced**: per-file status + aggregate counts feed the dashboard;
  failures are user-visible with retry, never silent (brief §9.3).

## 8. Quota management (brief §9.3)

- Client tracks per-provider `quota()` and per-file accounting; **server-side
  enforcement** is authoritative for the managed provider (Supabase: bucket
  size limit + RLS + a `check_quota` guard in the upload path — client limits
  are advisory only).
- On quota exhaustion: clear status ("StudyDesk cloud storage is full — 2.1 GB
  of 2.0 GB used"), uploads pause (not fail), local work continues, student is
  pointed at: clear cache / upgrade / connect BYO provider. **No data loss**;
  pending uploads stay queued.
- Free allowance: *D1 resolved (recommendation)* — **500 MB of live file
  content**, inside a bucket hard-capped at **1 GB**, with versions and
  snapshots budgeted separately inside the same bucket:

  | Budget (free tier, inside one 1 GB bucket) | Cap | Trim rule |
  |---|---|---|
  | Live file content | 500 MB | uploads pause at the cap |
  | Versions (K=3, ≤2× per file) | 250 MB | oldest versions evicted first |
  | Structured snapshots (7 daily + 4 weekly, gzip) | 200 MB | oldest snapshot dropped |
  | Operational headroom / trash overlap | ~50 MB | — |

  Why 500 MB and not 1 GB: Supabase Free grants **1 GB stored and 50 MB per
  file**, and the next step is the **$25/mo Pro plan** — so the free allowance
  must be a *whole-bucket* design, not a live-file number, or versioning and
  trash silently consume the headroom and the project hits quota pauses
  (provider research §1.1, §7). 500 MB also benchmarks sensibly against the
  market: Zotero gives 300 MB of file storage free with paid tiers from
  $20/yr, and Obsidian's paid Standard tier gives 1 GB (research §1.6, §1.11).
  Per-file limit 50 MB matches the platform ceiling; larger files are the
  trigger to recommend a BYO destination.

## 9. Security & privacy (brief §12 requirements — all mandatory)

| Requirement | Design response |
|---|---|
| Private buckets | Single private bucket; no public object URLs ever |
| Owner-scoped access | Storage RLS policies: `bucket_id = 'usrs-files' AND (storage.foldername(name))[1] = auth.uid()::text`; registry tables RLS `user_id = auth.uid()` |
| Short-lived signed URLs | ≤ 15 min TTL, created on demand per replica read; never persisted |
| Encryption in transit/at rest | TLS + provider-managed at-rest encryption (Supabase/Drive/OneDrive all provide this) |
| E2E encryption | *D4 (open — defer)*: key-recovery problem; brief §12 warns against unrecoverable designs. Phase-later option: per-user key wrapped by a recovery code; not in the first milestone |
| Minimal OAuth scopes | BYO adapters request `drive.file` (Drive) / `Files.ReadWrite` (OneDrive) — app-created files only; documented per adapter |
| Explicit provider disconnect | Disconnect = revoke token + user choice: leave copies (default) or purge app-created files (counted and confirmed first) |
| Account deletion / export | Deletion = purge bucket prefix + registry rows + snapshots (30-day grace); export = existing ZIP + cloud metadata JSON |
| No credentials in logs | Tokens stay in provider SDK memory; queue records hold no tokens; dist secret-scan gate already in CI [V] |

## 10. Student scenarios (brief §13) — design-level answers

| Scenario | What happens | Recoverable? |
|---|---|---|
| Browser data cleared | local replicas gone; cloud registry + objects remain; sign-in restores metadata, bytes re-download on demand (pinned first) | yes |
| Device lost / changed | same as above from the new device; pinned set re-materialises | yes |
| No internet for days | full offline feature set; file ops queue; versions/replicas reconcile on reconnect | yes |
| Local storage full | eviction of unpinned caches (never remote); pinned files preserved; dashboard warns | yes |
| Cloud quota exhausted | uploads pause with clear status; downloads/offline unaffected | yes |
| Provider unavailable | files with remaining replicas still open; queue retries; status shows which location failed | yes |
| Upload interrupted | resume/restart via idempotent queue; verification gate | yes |
| Accidental deletion | 30-day trash; restore returns file + metadata | yes |
| Wrong deletion synced everywhere | trash window is server-side: versions survive the sync | yes |
| Account deleted | 30-day grace then full purge; export beforehand is always available | by design |
| Provider disconnected | default: copies stay in that provider; explicit purge option with counts | user choice |
| Two devices edit offline | structured data: unchanged (existing reconciliation); **files are content-addressed** — concurrent uploads create two versions, both recoverable (no silent loss) | yes |
| Local DB corrupted | cloud registry is authoritative for metadata; local bytes re-verified by checksum on access | yes |
| Wants to export everything | ZIP v1 (preserved) + metadata JSON; BYO copies remain student-owned | yes |
| Wants to migrate providers | replica-set model: add new provider, copy, verify, retire old — per file, verifiable | yes |

## 11. Phased implementation plan (proposal — each phase needs approval)

| Phase | Delivers | Preserves |
|---|---|---|
| **P1 — Foundation** | provider interface; Supabase adapter; registry tables + RLS; upload/download/verify pipeline behind a flag; materials metadata v3 migration | ZIP export/import unchanged; structured sync unchanged; offline behavior unchanged |
| **P2 — Policy & dashboard** | smart policy + pinning; eviction; storage dashboard (usage, pending, failed, last-verified backup) | P1 behavior when untouched |
| **P3 — Protection** | versioning; 30-day trash (server-enforced); daily structured snapshots | snapshot restore reuses validated import path |
| **P4 — BYO cloud** | Drive + OneDrive adapters; OAuth consent flows; disconnect flows | managed provider unchanged |
| **P5 — Resilience** | independent backup destination (per D3); provider migration tooling | all previous phases |

Data migration: `studydesk.materials` v1 → v3 (adds replica set, lifecycle
state, links); migration function registered in the existing envelope
mechanism [V pattern]; rollback = previous envelope remains readable (additive
fields only).

## 12. Decisions

Recommendations are research-backed (see §15). **All nine decisions below were
ruled on by the product owner on 2026-11-18**; the ruling is recorded verbatim
in §12.1. A ruling is *not* approval to implement — M1 still requires its own
sign-off (§14).

| ID | Decision | Recommendation | Product-owner ruling |
|---|---|---|---|
| D1 | Free cloud allowance size | **500 MB live content**, whole-bucket design: 1 GB bucket hard cap, 250 MB versions, 200 MB snapshots (§8) | **Agreed provisionally**, subject to cost validation |
| D2 | Where daily snapshots live | **Supabase `usrs_backups`**, gzip, 7 daily + 4 weekly, 200 MB budget | **Agreed**, provided snapshots are explicitly documented as *non-independent* backups |
| D3 | Independent backup destination | **Cloudflare R2 in P5** ($0 ≤10 GB, no egress); BYO mirror as a later opt-in | **Agreed** as the proposed destination |
| D4 | E2E encryption timing | defer; design key-recovery first | **Deferred** until key recovery and multi-device implications are designed |
| D5 | Version retention (K per file) | **K=3 + 2× per-file byte cap** | **Agreed provisionally**, subject to storage-cost validation |
| D6 | Structured-data merge strategies beyond document-LWW | separate initiative after USRS P1 | **Split out** — remains a separate architectural initiative |
| D7 | Confirm 30-day trash window | yes — matches Notion/Drive/OneDrive | **Agreed** |
| D8 | Free-tier recovery policy | trash, versions and snapshots stay free; never gate recovery behind payment | **Agreed — binding principle**: recovery and export of existing student data are never paywalled |
| D9 | Upload cap above 50 MB on free tier | keep 50 MB; route larger files to BYO destinations | **Agreed provisionally**, subject to provider and student-needs research |

### 12.1 Decision log — product owner, 2026-11-18

Recorded verbatim, with what each condition requires before it stops being
provisional.

- **D1 — "Provisionally agree with 500 MB, subject to cost validation."**
  Validation input already exists: the cost model (provider research §7) prices
  Light/Typical/Heavy profiles and shows 500 MB live + 250 MB versions + 200 MB
  snapshots fits inside the free 1 GB bucket. What would change the number is
  *observed* usage, not further modelling: if real student libraries exceed
  ~500 MB before the first semester ends, the choice is BYO/R2 overflow (free at
  this scale) or Supabase Pro at $25/mo — not a smaller free tier.
- **D2 — "Agree with Supabase snapshots, provided they are explicitly
  documented as non-independent backups."** Satisfied in three places: §0
  invariant 3 ("sync ≠ backup"), §6 item 3 ("snapshots in the same Supabase
  project are not an independent backup"), and §9's dashboard reporting
  requirement. Treated as a **release gate for P3**: the snapshot UI must not
  carry a backup badge that implies independence.
- **D3 — "Agree with Cloudflare R2 as the proposed independent backup
  destination."** Stays a *proposal* inside P5; P5 does not start until the
  provider account, presigning path (Edge Function or Worker) and the
  "independently backed up" wording are specified.
- **D4 — "Defer end-to-end encryption until key recovery and multi-device
  implications are properly designed."** Recorded as an explicit non-goal for
  P1–P5. No key management is to be introduced incidentally by any phase.
- **D5 — "Provisionally agree with three retained versions, subject to
  storage-cost validation."** The 2× per-file byte cap is the safety valve: even
  without further validation, version storage cannot exceed twice a file's size.
  Validation = confirming that in the cost model (provider research §7).
- **D6 — "Keep structured-data conflict resolution as a separate architectural
  initiative."** USRS must not change `study_records`, the outbox, or merge
  semantics. Recorded as a boundary on every phase, not a backlog item inside
  USRS.
- **D7 — "Agree with a 30-day recovery window."** Fixed product promise;
  changing it is a product decision, not a configuration toggle.
- **D8 — "YES. Recovery and export of existing student data must never be
  paywalled."** Binding. Consequences: trash, versions, snapshots and ZIP export
  are available on the free tier; any future paid tier sells *capacity*
  (storage, versions beyond K, BYO conveniences), never access to existing data.
  This is a constraint on monetisation design, not just on USRS.
- **D9 — "Provisionally agree with the 50 MB per-file limit, subject to provider
  and student-needs research."** Both reports are now in the repository and both
  bear on it: 50 MB is the Supabase **free-plan** platform ceiling (provider
  research §1.1), while BYO destinations allow far larger files (Drive resumable
  sessions; OneDrive upload sessions — provider research §4.3, §5.1) and
  competitor file caps range from 5 MB (Obsidian Standard) to 200 MB (Obsidian
  Plus) (research §1.6). The provisional cap is therefore *platform-bound, not
  product-chosen*; the open sub-question is whether BYO uploads above 50 MB
  should be allowed in P4.

## 13. Risks & trade-offs

| Risk | Mitigation |
|---|---|
| IndexedDB eviction (browsers may evict under pressure) | request `navigator.storage.persist()`; pinned files re-download; verification loop repairs `missing` replicas |
| localStorage metadata growth (replica sets) | envelope stays small: metadata rows only, no hashes-of-hashes bloat; cap tracked replicas per file |
| Cost creep from versioning | K=3 + 2× byte cap; content-hash dedupe; whole-bucket quota accounting (§8) |
| Quota exhausted by history, not by content (Obsidian's documented failure) | versions and snapshots are trimmed automatically and shown in the dashboard *before* the wall; uploads pause, they do not fail |
| Same-project snapshots mistaken for a backup | dashboard wording states the protection boundary; manual ZIP labelled as the independent copy until D3 |
| OAuth scope mistakes on BYO | `drive.file`-class scopes only; adapter capability table reviewed before P4 |
| Pipeline bugs corrupt bytes | checksum verify on every transfer; server-side immutable hash-path objects; no in-place overwrites |
| Silent regression of offline behaviour (reported in competitor changelogs) | CI test boots the built app with the network blocked and asserts all ten collections render |
| Migration damages trust (competitor precedent) | additive-only envelopes, v1 ZIP always importable, documented rollback |
| Feature-flag drift | P1 ships dark (no UI exposure) until P2 dashboard makes status visible |

## 14. First implementation milestone (for approval — NOT started)

**Proposed Milestone USRS-M1** = Phase 1 Foundation, scoped as:
1. `StorageProvider` interface + `SupabaseStorageAdapter` (put/get/verify/quota)
2. `usrs_files` / `usrs_replicas` / migration SQL with RLS (SQL migration file + dashboard-applied, per §21 approval rule)
3. Transfer queue (IndexedDB) with resume/idempotency/verification
4. Materials metadata v3 migration (additive)
5. Upload path wired to Materials "upload to cloud" action behind a feature flag; download + verify path; manual per-file actions only (no policy automation yet)
6. Tests: unit (interface contract, queue semantics, checksum gate), integration (adapter against a test bucket), migration round-trip, offline-boot regression (§13), and the brief's scenario checks that P1 can answer
7. ZIP export/import untouched and regression-tested

Explicitly excluded from M1: smart policy, dashboard, versions, trash, BYO,
snapshots (Phases 2–5). Structured-data sync code is untouched.

**Approval still required on: the architecture in §1–§11 and milestone M1
(§14).** The research reports have been reviewed and decisions D1–D9 ruled on
(§12.1); those rulings are *not* authorisation to implement. On approval,
implementation proceeds phase by phase with its own PRs and production-change
checklist (SQL migration and any Supabase dashboard change require separate
explicit approval per brief §21). Until then: no schema migration, no bucket,
no new dependency, no change to sync or backup code.

## 15. Research inputs and what changed in this draft

Two research reports feed this specification:
`research/competitor-and-student-needs.md` and
`research/storage-providers-and-costs.md`. Seven changes came out of them.

1. **Quota is whole-bucket, not per-feature (§8).** Supabase Free is 1 GB with a
   50 MB per-file cap and the next step is $25/mo. Obsidian's best-documented
   complaint is quota exhaustion caused by version history, which stops sync
   entirely. So versions and snapshots get explicit budgets *inside* the same
   1 GB, with automatic trimming, and uploads pause rather than fail.
2. **Free allowance set at 500 MB live content (§8, D1).** Benchmarked against
   Zotero (300 MB free file storage, paid from $20/yr) and Obsidian (1 GB on a
   $4/mo paid tier). Slightly more generous than Zotero, well inside the free
   platform, and honest about the constraint.
3. **Version retention reduced to K=3 with a 2× byte cap (D5).** The cost model
   assumes ~2× overhead; K=5 on frequently-edited files breaks that assumption
   without user benefit for binary course materials.
4. **30-day trash confirmed (D7).** Notion (30 days on every plan), Google Drive
   (30 days since 2020) and OneDrive (~30 days) converge on the same window.
   Matching it means no explanation is needed and no surprise at day 31.
5. **Pending-work visibility promoted to a hard requirement (§7).** Todoist's
   own documentation warns that offline changes are *deleted* if the app closes
   before syncing; OneNote users are told never to sign out because it clears
   the cache. The durable queue must therefore be visible ("N files waiting"),
   and clearing local data must never be a step in a normal flow.
6. **Snapshot-layer honesty (§6, D2).** Same-project backups do not survive
   project loss. The dashboard must distinguish "backed up" (device loss / user
   error) from "independently backed up" (ZIP / R2) instead of showing one
   green tick — directly implementing the brief's §9.3 prohibition on unverified
   backup claims.
7. **Recovery is never the paid feature (D8), and migrations are additive.**
   Todoist puts backups behind Pro; Evernote's free tier eroded to 50 notes;
   MyStudyLife and Logseq lost trust in data-touching redesigns. StudyDesk's
   counter-position: free recovery, additive migrations, v1 ZIP forever.

