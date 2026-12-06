# Storage Provider & Cost Research

**For:** StudyDesk Unified Storage & Recovery System (USRS) specification
**Research date:** 2026-11-17 (all URLs accessed on this date unless noted)
**Scope:** web research only; no repository code was modified.

**Evidence standards used in this document:**

- **Verified fact** — stated in official vendor documentation; cited URL included.
- **Research finding** — corroborated by multiple credible sources.
- **Inference** — reasoned conclusion from verified facts; labeled.
- **Recommendation** — proposed direction for USRS; labeled.
- Anything not covered above is explicitly marked **unverified**.

---

## 1. Supabase Storage

Supabase Storage is the candidate "StudyDesk-managed cloud storage" since StudyDesk already uses Supabase Auth. Everything below is from official Supabase docs.

### 1.1 Plans, quotas, pricing

**Verified fact** — [Supabase Pricing](https://supabase.com/pricing), [Storage pricing docs](https://supabase.com/docs/guides/storage/pricing), [Billing docs](https://supabase.com/docs/guides/platform/billing-on-supabase) (accessed 2026-11-17):

| Meter                                                       | Free                                       | Pro ($25/mo base)                   | Overage                                         |
| ----------------------------------------------------------- | ------------------------------------------ | ----------------------------------- | ----------------------------------------------- |
| File storage                                                | **1 GB**                                   | **100 GB**                          | $0.0213/GB-month (metered as $0.00002919/GB-hr) |
| Egress (uncached, unified across DB/Auth/Storage/Functions) | 5 GB                                       | 250 GB                              | $0.09/GB                                        |
| Cached egress (CDN cache hits, storage only)                | 5 GB                                       | 250 GB                              | $0.03/GB                                        |
| Max file upload size (global setting)                       | **50 MB**                                  | **500 GB**                          | —                                               |
| CDN                                                         | Basic CDN                                  | Smart CDN                           | —                                               |
| Image transformations                                       | Not included                               | 100 origin images                   | $5 per 1,000 origin images                      |
| Other                                                       | 2 projects, paused after 1 week inactivity | No pausing; spend cap on by default | —                                               |

Notes:

- **Verified fact** — storage is billed in GB-hours (average stored size over the billing period), not month-end snapshot: Free quota = 744 GB-hrs (≈1 GB constant), Pro = 74,400 GB-hrs ([Storage pricing](https://supabase.com/docs/guides/storage/pricing)).
- **Verified fact** — the 50 MB free-plan upload ceiling and the 500 GB paid ceiling come from the pricing page and the usage docs; buckets can set a lower per-bucket limit, never higher ([Supabase pricing](https://supabase.com/pricing); corroborated by [Plutonapps summary, checked 2026-11-06](https://www.plutonapps.com/resources/lovable-supabase-storage-quota)).
- **Verified fact** — on the Free plan, exceeding egress/storage quotas leads to notification → grace period → restrictions (project pause / read-only / HTTP 402), never overage billing; spend caps work the same way on Pro ([Egress docs](https://supabase.com/docs/guides/storage/serving/bandwidth); behavior corroborated by AxonBuild's 2026 analysis — Research finding for the enforcement details).
- **Verified fact** — the number of buckets per project is not published as a hard numeric limit in the docs reviewed; treat any specific bucket-count claim (e.g. "100 buckets") as **unverified**.
- **Research finding** — the egress quota is organization-wide and _unified_: database, auth, edge-function, and storage downloads all draw from the same uncached egress pool ([Bandwidth & Storage Egress](https://supabase.com/docs/guides/storage/serving/bandwidth); [billing docs](https://supabase.com/docs/guides/platform/billing-on-supabase)).

### 1.2 Resumable / TUS uploads

**Verified fact** — [Resumable Uploads docs](https://supabase.com/docs/guides/storage/uploads/resumable-uploads) (accessed 2026-11-17):

- Supabase Storage implements the **TUS protocol** (via `tus-node-server`); recommended for files > 6 MB or unstable networks.
- Client: `tus-js-client` or Uppy. Endpoint: `https://<project>.storage.supabase.co/storage/v1/upload/resumable` (direct storage hostname recommended for performance).
- **Chunk size must currently be fixed at 6 MB** (doc note: "it must be set to 6MB (for now)").
- The unique TUS upload URL is **valid for up to 24 hours**; after expiry the upload restarts.
- Concurrency: only one client may write to a given upload URL (409 Conflict otherwise); `x-upsert: true` makes last-writer-wins.
- **Signed upload URLs**: `createSignedUploadUrl(path, { upsert })` returns a token passed in the `x-signature` header, enabling unauthenticated/resumable uploads without a bearer JWT ([docs](https://supabase.com/docs/guides/storage/uploads/resumable-uploads); feature introduced in [Storage v3 blog](https://supabase.com/blog/storage-v3-resumable-uploads)).

### 1.3 Signed URLs

**Verified fact** — [Serving assets](https://supabase.com/docs/guides/storage/serving/downloads), [URL signing keys](https://supabase.com/docs/guides/storage/security/signing-keys), [createSignedUrl reference](https://supabase.com/docs/reference/python/storage-from-createsignedurl) (accessed 2026-11-17):

- `createSignedUrl(path, expiresInSeconds)` issues time-limited download URLs for private buckets; expiry is caller-chosen in seconds (docs show 60 s and 60,000 s examples). A documented maximum expiry value was not found — treat any "max 1 year" claim as **unverified**.
- Signed URLs are JWTs signed with a **dedicated per-project URL signing key**, separate from the Auth JWT key; they survive Auth key rotation and remain valid until expiry.
- **No per-URL revocation**: to revoke, delete/move/rename the object, or rotate the signing key (then revoke the old key). Revoked URLs may still be served from CDN cache until purged.
- Signed URLs can carry `transform` options (image transformations) and `download` disposition.

### 1.4 Row Level Security on `storage.objects`

**Verified fact** — [Storage Access Control](https://supabase.com/docs/guides/storage/security/access-control) (accessed 2026-11-17):

- By default, no uploads are permitted to a bucket until RLS policies exist on the `storage.objects` table (INSERT required; SELECT+UPDATE additionally needed for upsert).
- Policies can restrict by `bucket_id` and path segment, e.g. `(storage.foldername(name))[1] = (select auth.jwt()->>'sub')` — the canonical "user owns their folder" pattern. An `owner_id` column exists on `storage.objects` and can be used in SELECT policies.
- Public buckets bypass access control for reads only; uploads/deletes/moves/copies still require policies.
- S3 protocol: **access keys grant full access to all buckets and bypass RLS (server-side only)**; alternatively a **session token** (project ref as access key id, anon key as secret, user JWT as session token) enforces RLS on all S3 operations ([S3 Authentication](https://supabase.com/docs/guides/storage/s3/authentication)).

### 1.5 S3 compatibility

**Verified fact** — [S3 Compatibility](https://supabase.com/docs/guides/storage/s3/compatibility), [S3 Authentication](https://supabase.com/docs/guides/storage/s3/authentication) (accessed 2026-11-17):

- S3 protocol endpoint at `https://<project>.storage.supabase.co/storage/v1/s3`, AWS Signature V4, must be enabled in dashboard settings. Works with rclone, AWS CLI, Cyberduck.
- Implemented: ListBuckets, CreateBucket, HeadObject, GetObject (with Range), PutObject, DeleteObject(s), CopyObject, and full multipart upload (CreateMultipartUpload / UploadPart / CompleteMultipartUpload / AbortMultipartUpload / ListParts).
- REST, resumable (TUS), and S3 protocols are interoperable (upload via one, list via another).
- **Limitations relevant to USRS:**
  - `Content-MD5` is **not** supported on PutObject / CreateMultipartUpload / UploadPart (no MD5 checksum verification via S3 protocol).
  - No SSE-C, no object tagging, no object locking, no ACLs.
  - **S3 versioning is not supported — "Deleted objects are permanently removed and cannot be restored."** There is no Supabase-native trash or file-version feature (see §6.3).

### 1.6 Image transforms

**Verified fact** — [Image Transformations docs](https://supabase.com/docs/guides/storage/serving/image-transformations) and [usage/billing docs](https://supabase.com/docs/guides/platform/manage-your-usage/storage-image-transformations) (accessed 2026-11-17): on-the-fly resize/optimize, **Pro plan and above only**; billed per distinct **origin image** transformed per cycle (100 included, then $5 per 1,000, ceiling-rounded per package). Free plan: not available. Irrelevant for encrypted blobs (can't transform ciphertext) — **Inference**.

### 1.7 USRS gaps in Supabase Storage

**Verified fact** — no server-side trash, no object versioning, no lifecycle rules exposed through the managed API; deletes are permanent ([S3 Compatibility](https://supabase.com/docs/guides/storage/s3/compatibility)). **Inference:** soft-delete (~30-day recovery) and historical versions must be modeled by USRS itself — e.g. `deleted_at` + scheduled purge job, and version objects stored as new paths with metadata rows — because neither Supabase nor (partially) the BYO providers provide it.

---

## 2. Cloudflare R2

Candidate as alternative primary or independent backup destination.

### 2.1 Pricing and free tier

**Verified fact** — [R2 Pricing docs](https://developers.cloudflare.com/r2/pricing/) (updated Oct 30, 2026; accessed 2026-11-17), [Cloudflare pricing](https://www.cloudflare.com/pricing.md):

| Component                                                                                   | Free tier (monthly)                              | Paid rate                                                            |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------- |
| Standard storage                                                                            | **10 GB-month**                                  | $0.015/GB-month                                                      |
| Infrequent Access storage                                                                   | — (free tier does not apply)                     | $0.01/GB-month + $0.01/GB retrieval; 30-day minimum storage duration |
| Class A operations (write/list: PutObject, CreateMultipartUpload, UploadPart, ListObjects…) | **1 million**                                    | $4.50/million                                                        |
| Class B operations (read: GetObject, HeadObject…)                                           | **10 million**                                   | $0.36/million                                                        |
| Egress to internet                                                                          | **Free**                                         | **Free** (all storage classes)                                       |
| Buckets                                                                                     | First 100,000 included                           | $0.10 per additional bucket/month                                    |
| Free operations                                                                             | DeleteObject, DeleteBucket, AbortMultipartUpload | —                                                                    |

- **Verified fact** — usage is rounded **up** to the next billing unit (1.1 GB-month bills as 2) ([R2 pricing](https://developers.cloudflare.com/r2/pricing/)).
- **Research finding** — enabling R2 requires adding a payment method to the Cloudflare account (commonly reported; not verified against official docs this session) — **unverified detail**.

### 2.2 S3-compatible API, presigned URLs, CORS

**Verified fact** — [R2 S3 get-started](https://developers.cloudflare.com/r2/get-started/s3/), [S3 API compatibility](https://developers.cloudflare.com/r2/api/s3/api/), [Presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/), [CORS docs](https://developers.cloudflare.com/r2/buckets/cors/) (accessed 2026-11-17):

- S3-compatible endpoint `https://<ACCOUNT_ID>.r2.cloudflarestorage.com`; any S3 SDK/tool works by changing the endpoint; region is `auto`.
- Presigned URLs support **GET, PUT, HEAD, DELETE** (no `POST` form uploads); expiry from **1 second to 7 days (604,800 s)**; signed with AWS SigV4 locally (no server round-trip needed to generate).
- Browser use requires a bucket CORS policy (AllowedOrigins/Methods/Headers); `ExposeHeaders: ["ETag"]` is recommended so JS can verify uploads; expired presigned URLs return `403 ExpiredRequest` **without** CORS headers (browser JS can't read the error body).
- `Content-MD5` **is** supported on PutObject (unlike Supabase), and conditional ops (If-Match/If-None-Match) work on Get/Put.
- **Verified fact** — the R2 Workers binding cannot generate presigned URLs; signing must be done with an S3 client (e.g. `aws4fetch`, built on `fetch` + `SubtleCrypto`) using R2 API token credentials ([Presigned URLs](https://developers.cloudflare.com/r2/api/s3/presigned-urls/)).

### 2.3 Relevance

**Inference:** R2's 10 GB free tier + zero egress fees make it the strongest low-cost option for StudyDesk's _backup destination_ and for _attachment overflow_ beyond Supabase's 1 GB free tier. The architectural catch: a pure-static PWA cannot safely hold the R2 secret access key, so presigned-URL generation needs a tiny trusted signer (a Cloudflare Worker on the free plan, or a Supabase Edge Function holding R2 credentials). That is a backend of sorts, though it can stay free at StudyDesk scale — see §8.

---

## 3. Firebase Storage (Google) — brief

**Verified fact** — [Firebase Pricing](https://firebase.google.com/pricing) (accessed 2026-11-17):

- **Cloud Storage for Firebase is not available on the no-cost Spark plan.** Since February 3, 2026, Spark projects lost access to Cloud Storage buckets; using it requires the pay-as-you-go **Blaze** plan with a payment method on file (corroborated by [StitchDB analysis, Nov 2026](https://stitchdb.com/blog/firebase-pricing-explained) and [BudgetForge correction, Sep 2026](https://www.budgetforge.dev/tools/firebase-pricing-2026) — Research finding).
- Blaze no-cost allowances: legacy `*.appspot.com` buckets — 5 GB stored, then $0.026/GB; 1 GB/day download, then $0.12/GB; 20K uploads/day, 50K downloads/day free. New `*.firebasestorage.app` buckets — 5 GB-months stored, **100 GB/month download**, 5K uploads/month, 50K downloads/month, then Google Cloud Storage rates; **no-cost quota only in us-central1 / us-west1 / us-east1**.
- Security Rules instead of SQL RLS; uploads via resumable protocol under the hood (GCS).

**Inference:** Firebase is a poor fit for StudyDesk: it forces a billing account on every deployment (including free ones), duplicates Supabase's role, and its egress pricing ($0.12/GB legacy) is 4–13× Supabase/R2. Relevance here is mainly as a pricing sanity check; not recommended for USRS (**Recommendation**).

---

## 4. Google Drive API (bring-your-own)

### 4.1 What a browser OAuth app can do

- **Verified fact** — the implicit grant flow is officially "considered insecure for browser-based SPAs" and Google directs developers to **Authorization Code flow with PKCE** via Google Identity Services ([OAuth 2.0 for Client-side Web Applications](https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow), updated 2026-10-29). Per Google's comparison table, the code model issues refresh tokens and supports offline use, but Google frames it as needing a backend "for endpoint hosting and storage" of refresh tokens ([Choose a user authorization model](https://developers.google.com/identity/oauth2/web/guides/choose-authorization-model)). **Research finding** — RFC 10017 (OAuth 2.0 for Browser-Based Apps) is the standards-level reference: public clients must use auth-code + PKCE, tokens in memory only ([oauth.net](https://oauth.net/2/browser-based-apps/)). Whether Google reliably issues refresh tokens to a pure SPA client (no backend) is **unverified**; plan for re-consent or short-lived sessions.
- **Verified fact** — Drive API is plain REST over HTTPS with CORS-friendly browser use (fetch with Bearer token); uploads support `media`, `multipart`, and `resumable` types ([Upload file data](https://developers.google.com/workspace/drive/api/guides/manage-uploads)).

### 4.2 Quota model

- **Verified fact** — every Google Account includes **15 GB free, shared across Gmail, Drive, and Google Photos**; over-quota blocks new uploads across those services; 2 years over quota risks content deletion ([Google One](https://one.google.com/about/); [How your Google storage works](https://support.google.com/googleone/answer/9312312)).
- **Verified fact** — files StudyDesk creates in the user's Drive (including `appDataFolder`) **count against the student's own quota** ([appDataFolder guide](https://developers.google.com/workspace/drive/api/guides/appdata): the folder lives in the user's My Drive; [storage help](https://support.google.com/drive/answer/6374270)). BYO therefore shifts storage cost to the student's own allowance — the core of §7's "free" column.

### 4.3 Resumable uploads

**Verified fact** — [Upload file data](https://developers.google.com/workspace/drive/api/guides/manage-uploads) and [files.create reference](https://developers.google.com/drive/api/reference/rest/v3/files/create) (accessed 2026-11-17):

- Resumable upload (`uploadType=resumable`): POST to `/upload/drive/v3/files?uploadType=resumable`, receive session URI in `Location` header; **session URI expires after one week**.
- Data sent via PUT to the session URI; chunks must be **multiples of 256 KiB** (final chunk excepted); `Content-Range: bytes start-end/total`; on interruption, empty PUT with `Content-Range: */total` returns `308 Resume Incomplete` + `Range` header of received bytes; `404` = session expired.
- Maximum file size accepted by `files.create`: **5,120 GB**; the Drive-wide user upload cap is **5 TB** and the daily upload cap is **750 GB/day** (stated for Workspace users; consumer accounts are commonly subject to the same 750 GB/day — the consumer-specific number is **unverified** this session).
- 4xx (incl. 403) during a resumable upload = restart the session; 5xx = retry/resume.

### 4.4 Scopes and their implications

**Verified fact** — [Choose Google Drive API scopes](https://developers.google.com/workspace/drive/api/guides/api-specific-auth), [appDataFolder guide](https://developers.google.com/workspace/drive/api/guides/appdata) (accessed 2026-11-17):

- `https://www.googleapis.com/auth/drive.file` (**non-sensitive**): create/modify only files the app created or that the user opened/shared via the Picker. Implication: files _created by the app_ are fully manageable with this scope — good for a StudyDesk-managed Drive folder. It does **not** grant access to other files (404 by design) — confirmed by Google Developer Forum discussion, Feb 2026 ([source](https://discuss.google.dev/t/how-to-download-file-from-google-drive-with-drive-file-scope/332290) — Research finding).
- `https://www.googleapis.com/auth/drive.appdata` (**non-sensitive**): access only to the hidden per-app `appDataFolder`. Constraints: contents are hidden from the user and other apps, **cannot be shared, moved across spaces, or trashed** ("Files within the Application Data folder cannot be trashed"), and the folder **is deleted when the user uninstalls the app from Drive or deletes the app's data folder** — a real data-loss vector USRS must warn about.
- `https://www.googleapis.com/auth/drive` (**restricted**): full access; requires verification, and apps storing restricted-scope data on servers need a security assessment — avoid ([scopes guide](https://developers.google.com/workspace/drive/api/guides/api-specific-auth)).
- App verification: non-sensitive scopes need only basic verification; unverified apps display a warning screen during testing.

### 4.5 Rate limits

**Verified fact** — [Drive API usage limits](https://developers.google.com/workspace/drive/api/guides/limits) (updated for new quotas effective May 1, 2026; accessed 2026-11-17): per minute per project **1,000,000 quota units**; per minute per user per project **325,000 quota units**; per day per project **1 TB egress**; 403 `user rate limit exceeded` / 429 with exponential backoff. A single StudyDesk user driving a few hundred Drive calls/day is nowhere near these — **Inference**.

### 4.6 Trash and version history

**Verified fact** — [Trash or delete files](https://developers.google.com/workspace/drive/api/guides/delete), [Manage file revisions](https://developers.google.com/workspace/drive/api/guides/manage-revisions) (accessed 2026-11-17):

- Trashed files are **automatically deleted after 30 days**; restorable until then; **trash contents still consume quota**.
- Blob revisions not marked `keepForever` are "typically preserved for 30 days" and purgeable earlier if ≥100 non-kept revisions accumulate; up to **200 revisions per file** can be marked `keepForever` (they count against quota); head revision is never auto-purged.

**Inference:** Drive gives USRS a free, quota-consumed 30-day trash + revision store for BYO users, but USRS should still keep its own soft-delete metadata so behavior is identical across providers (Drive trash is user-visible and user-emptiable; `appDataFolder` files cannot be trashed at all).

---

## 5. Microsoft OneDrive / Graph API (bring-your-own)

### 5.1 Upload session API (large files)

**Verified fact** — [driveItem: createUploadSession](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0), [UploadSession resource](https://learn.microsoft.com/en-us/graph/api/resources/uploadsession?view=graph-rest-1.0) (accessed 2026-11-17):

- `POST /me/drive/items/{parent}:/{name}:/createUploadSession` (or `special/approot:`) returns `{ uploadUrl, expirationDateTime, nextExpectedRanges }`.
- Upload fragments via **PUT** to `uploadUrl` (no Authorization header on fragment PUTs); each request **< 60 MiB**; fragment sizes **must be multiples of 320 KiB (327,680 bytes)**; fragments must be sent **sequentially**.
- **Best practices**: use resumable for files > 10 MiB; recommended fragment 5–10 MiB; resume by `GET uploadUrl` → `nextExpectedRanges`; `404` = session gone, restart; session `expirationDateTime` is extended by each uploaded fragment; abandoned sessions discard their fragments.
- Conflict behavior via `@microsoft.graph.conflictBehavior: fail | replace | rename`; `deferCommit` for explicit final commit; **507 Insufficient Storage** returned at session creation if `fileSize` exceeds quota (useful as a pre-flight quota check).

### 5.2 Scopes

**Verified fact** — [OneDrive permission scopes](https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference?view=odsp-graph-online), [App Folder docs](https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/special-folders-appfolder?view=odsp-graph-online), [App folder in Graph](https://learn.microsoft.com/en-us/graph/onedrive-sharepoint-appfolder) (accessed 2026-11-17):

- `Files.ReadWrite` (delegated, no admin consent): read/create/update/delete the signed-in user's files — the practical minimum for a user-visible StudyDesk folder. `Files.ReadWrite.All` extends to shared files (not needed for own-folder use).
- `Files.ReadWrite.AppFolder` (delegated, no admin consent): full access to the app's own folder `Apps/{App Name}` via `/me/drive/special/approot`. Caveats from the docs: the permissions reference states this delegated permission **is only valid for personal accounts**, while the newer app-folder concept doc says app folders "work across OneDrive for work or school and OneDrive for home" — the exact work/school support status is **unverified**; personal-account use is clearly supported.
- Browser auth: MSAL.js with auth-code + PKCE is the standard SPA pattern (Microsoft identity platform docs; consistent with RFC 10017 — Research finding).

### 5.3 Quota model

**Verified fact** — [Microsoft storage FAQs](https://support.microsoft.com/en-us/onedrive/microsoft-storage-faqs), [quota resource type](https://learn.microsoft.com/en-us/graph/api/resources/quota?view=graph-rest-1.0) (accessed 2026-11-17):

- Free accounts: **5 GB** "unified Microsoft storage" shared across OneDrive files/photos, Outlook.com attachments, Teams attachments; Outlook.com mail gets a separate 15 GB.
- Microsoft 365 Personal/Family: 1 TB–2 TB; canceling reverts allowance to 5 GB.
- The Graph `quota` resource exposes `total/used/remaining/deleted` and `state: normal | nearing | critical | exceeded`; `deleted` = bytes in the recycle bin (i.e., trash counts against quota).
- Over quota: uploads/edits/sync blocked, files read-only; after ~6 months over quota Microsoft may delete the OneDrive. Personal accounts inactive long-term can be frozen (`0x8004def7`).

### 5.4 Trash retention and version history

**Verified fact** — [Microsoft storage FAQs](https://support.microsoft.com/en-us/onedrive/microsoft-storage-faqs) (recycle-bin contents count toward quota); retention windows corroborated by Microsoft Q&A and MSP360/Keeply summaries — Research finding for the numbers below:

- Personal OneDrive: recycle bin retains items ~**30 days**; if the bin is full, earliest items are auto-deleted after ~3 days. Work/school: **93 days** total across a two-stage recycle bin (first stage → second stage; clock does not reset when moved).
- Version history: SharePoint/OneDrive document libraries keep up to **500 major versions** by default (Microsoft Learn, via Keeply summary 2026); for personal accounts Microsoft support has stated the **last 25 versions** are retrievable via OneDrive Personal — treat the personal-account version cap as **unverified** (conflicting secondary sources; official per-plan numbers not located this session).

### 5.5 Rate limits

**Verified fact** — [Microsoft Graph throttling](https://learn.microsoft.com/en-us/graph/throttling), [Graph service-specific limits](https://learn.microsoft.com/en-us/graph/throttling-limits), [SharePoint throttling](https://learn.microsoft.com/en-us/sharepoint/dev/general-development/how-to-avoid-getting-throttled-or-blocked-in-sharepoint-online) (accessed 2026-11-17):

- Global: 130,000 requests / 10 s per app across all tenants.
- OneDrive/SharePoint requests are metered in **resource units** (single-item GET = 1; create/update/delete/upload = 2; permission ops = 5) with per-user, per-app-per-tenant, and per-tenant pools; user-level throttling defaults: 3,000 requests / 5 min, 50 GB/h ingress, 100 GB/h egress.
- Throttling → **HTTP 429 with `Retry-After`**; honoring `Retry-After` is required for fastest recovery. A single-student client doing occasional syncs will not approach these — **Inference**.

---

## 6. Cross-cutting technical patterns (with evidence)

### 6.1 Resumable/multipart uploads in browsers

- **Verified fact** — three production-grade browser-compatible patterns exist, all HTTP-only (no plugins):
  1. **TUS protocol** (open standard): create upload → PATCH chunks → optional HEAD offset probe. Supabase Storage implements it natively (6 MB chunks, 24 h URL life) ([Supabase docs](https://supabase.com/docs/guides/storage/uploads/resumable-uploads)).
  2. **Google Drive resumable sessions**: session URI + PUT + `Content-Range`, 256 KiB-aligned chunks, `308 Resume Incomplete` + `Range` resume probe, 1-week session life ([Drive docs](https://developers.google.com/workspace/drive/api/guides/manage-uploads)).
  3. **OneDrive upload sessions**: pre-authenticated `uploadUrl` + sequential PUT fragments (320 KiB multiples, <60 MiB each), `nextExpectedRanges` resume probe, per-fragment expiry extension ([Graph docs](https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0)).
- **Verified fact** — on the client side, chunking is done with `Blob.slice(start, end)` and `fetch`/XHR; progress via XHR `upload.onprogress` or streaming request bodies; S3-style raw multipart (per-part PUT + CompleteMultipartUpload) is also browser-usable when the provider's S3 API is reachable with presigned part URLs (R2 supports CreateMultipartUpload/UploadPart; its presigned-URL doc supports GET/PUT/HEAD/DELETE) ([R2 S3 API compat](https://developers.cloudflare.com/r2/api/s3/api/)).
- **Research finding** — the common resume-probe shape across all three (ask server "which bytes do you have?" → continue from offset) is the pattern USRS should standardize on in its provider interface; rclone does exactly this per-backend and exposes it as a uniform `--resume` behavior (rclone backend docs — Research finding).

### 6.2 Content-addressed storage / SHA-256 checksum verification

- **Verified fact** — `crypto.subtle.digest("SHA-256", buffer)` is available in all modern browsers **only in secure contexts (HTTPS)** — satisfied by GitHub Pages — and returns a 32-byte digest; supported algorithms are exactly SHA-1/256/384/512 (**no MD5**, no CRC32) ([MDN SubtleCrypto.digest](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest), available across browsers since Jan 2020).
- **Verified fact** — WebCrypto `digest()` has **no streaming input**: the whole input must fit in memory as an ArrayBuffer. For large files, hash in a Web Worker with an incremental JS implementation (e.g., hash-wasm/js-sha256), or hash per-part and compute a composite root — noting that per-chunk digests concatenated do **not** equal the whole-file SHA-256 ([MDN non-cryptographic uses of SubtleCrypto](https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API/Non-cryptographic_uses_of_subtle_crypto); chunk-vs-whole nuance corroborated by Transloadit and MPW engineering write-ups, 2026 — Research finding). A 2 GB hash ≈ 4–5 s laptop CPU, far worse on mid-range Android — budget accordingly (Research finding).
- **Verified fact** — S3-style integrity: `x-amz-checksum-sha256` (base64) can be sent on PutObject and **must be included in the presigned-URL signature** or the request fails `SignatureDoesNotMatch`; R2 also accepts `Content-MD5` on PutObject; Supabase's S3 PutObject supports **neither** MD5 nor checksum headers ([MPW write-up](https://www.media-processing-workflows.com/upload-fundamentals-browser-apis/file-api-blob-objects/computing-file-checksums-in-the-browser-with-web-crypto/) — Research finding; [Supabase S3 compat table](https://supabase.com/docs/guides/storage/s3/compatibility) and [R2 S3 compat table](https://developers.cloudflare.com/r2/api/s3/api/) — Verified facts). Supabase-native alternative: TUS metadata can carry a checksum and USRS can verify server-side via Edge Function, or simply compare byte lengths + client-side re-hash on download.
- **Verified fact** — content-addressed storage is the proven design in restic: repository data is stored as content-addressed encrypted pack files (`data/<hash>`), with an index mapping blob hashes to packs and snapshot manifests; the same digest serves dedup ("hash first, ask server if it already has it, skip the transfer") and integrity verification ([restic design/usage](https://restic.readthedocs.io/) as summarized in [restic+rclone pattern write-up](https://stackharbor.com/en/knowledge-base/restic-rclone-backend-pattern/) and the restic blog — Research finding for specifics; restic's content-addressed pack design is well documented upstream).
- **Verified fact** — a checksum proves integrity, not authenticity: it detects corruption and identity of bytes, not who made the file; bind the digest to the upload intent record with byte length + algorithm version, and don't use raw digests as public object keys for private media ([DEV Community analysis, Jul 2026](https://dev.to/gathmo/checksums-in-browser-uploads-what-they-prove-and-what-they-do-not-4af) — Research finding).

### 6.3 Soft-delete + trash-window patterns

- **Google Drive**: trash = soft delete with **30-day auto-purge**, restore via `trashed: false`, trash counts against quota ([Drive delete guide](https://developers.google.com/workspace/drive/api/guides/delete) — Verified fact). Note `appDataFolder` files **cannot be trashed** — deletes there are immediate and permanent ([appDataFolder guide](https://developers.google.com/workspace/drive/api/guides/appdata) — Verified fact).
- **OneDrive**: recycle bin ~**30 days personal / 93 days work-school** (two-stage), bin contents count against quota, personal bin full → earliest items purged after ~3 days ([storage FAQs](https://support.microsoft.com/en-us/onedrive/microsoft-storage-faqs) + Microsoft Q&A — Verified fact for quota-counting; Research finding for exact day counts).
- **Supabase Storage**: **no trash** — "Deleted objects are permanently removed and cannot be restored"; S3 versioning unsupported ([S3 compat](https://supabase.com/docs/guides/storage/s3/compatibility) — Verified fact).
- **Inference / Recommendation:** USRS must implement soft-delete at the **metadata layer** (e.g. `attachments.deleted_at`, `deleted_by`, purge-after timestamp), with the trash window enforced by USRS regardless of provider behavior. Providers' own trash becomes a _secondary_ safety net where it exists (Drive/OneDrive), and is irrelevant on Supabase/R2. This keeps ~30-day recovery semantics uniform across the three provider classes and survives a user emptying their Drive trash.

### 6.4 Provider-independent storage interface designs

- **Verified fact** — restic defines a small uniform `backend.Backend` interface (Stat/Load/Save/Delete/List + atomic-replace capability flag) behind a registry of per-provider factories (s3, azure, gs, b2, swift, local, sftp, rest, rclone); capabilities like `HasAtomicReplace` and per-backend `Hasher` are declared via `Properties()` ([restic backend architecture analysis](https://zread.ai/restic/restic/16-cloud-storage-backends); [restic blog on rclone backend](https://restic.net/blog/2018-04-01/rclone-backend/) — Research finding for the interface shape).
- **Verified fact** — rclone exposes **70+ backends** behind one config model and can even _serve_ restic's REST protocol over any backend (`rclone serve restic --stdio`), proving that a minimal verb set (put/get/stat/list/delete + streaming) suffices to span S3, WebDAV, and consumer clouds like Drive/OneDrive ([rclone serve restic docs](https://rclone.org/commands/rclone_serve_restic/); [restic blog](https://restic.net/blog/2018-04-01/rclone-backend/)).
- **Verified fact** — S3 is the de-facto interchange protocol: Supabase Storage and R2 both expose S3-compatible endpoints; WebDAV remains the interoperability layer for Nextcloud/ownCloud-style servers ([Supabase S3 compat](https://supabase.com/docs/guides/storage/s3/compatibility); [R2 S3](https://developers.cloudflare.com/r2/get-started/s3/); rest-server backends include WebDAV — Research finding).
- **Recommendation:** USRS's provider interface should be _smaller_ than S3: `beginUpload/resumeUpload` (TUS-or-session shaped), `put`, `get` (range-capable), `stat`, `list(prefix)`, `delete`, plus `verify(checksum)` and `signedUrl(ttl)` where supported. Declare per-provider capability flags (atomic replace? checksum header? trash? versioning?) exactly as restic does, and degrade gracefully.

### 6.5 Client-side E2E encryption trade-offs for browser apps

- **The key-recovery problem.** **Verified fact** — Proton documents it explicitly: SRP-based auth means the server never sees the password, so a password reset generates _new_ keys and old data becomes inaccessible unless the user holds the old password, a **recovery phrase** (BIP39 words encrypting a backup copy of the account key), a **recovery file**, device-stored keychains (saved to _browser web storage_ on trusted web sessions), or contact-assisted recovery ([Proton: data recovery with E2E encryption](https://proton.me/blog/data-recovery-end-to-end-encryption); [Proton recovery methods](https://proton.me/support/set-account-recovery-methods)).
- **Verified fact** — Cryptomator vaults derive a KEK from the password via scrypt and AES-key-wrap the masterkeys in `masterkey.cryptomator`; a human-readable **recovery key** (the decrypted masterkey in word form) is the only recovery path — "We cannot reset the password of a vault for you in any way" ([Cryptomator password & recovery key docs](https://docs.cryptomator.org/desktop/password-and-recovery-key/)). Cryptomator Hub solves _sharing/multi-device_ with device key pairs — **in browsers, private keys are non-extractable and stored in IndexedDB** — plus an Account Key for new-device recovery ([Cryptomator Hub docs](https://docs.cryptomator.org/security/hub/)).
- **Research finding** — full browser-based encryption/decryption of existing Cryptomator vaults is deliberately **not offered** ("No, not planned" — Cryptomator team, community thread Jun 2026), reflecting the trust problem of arbitrary browsers and the operational cost of client-side crypto in web apps ([Cryptomator community](https://community.cryptomator.org/t/online-encryption-decryption/17654)).
- **Trade-offs (Inference):** E2EE in StudyDesk would (a) kill server-side image transforms (Supabase transforms can't process ciphertext), (b) make BYO Drive/OneDrive files opaque to the user's own Drive search/preview, (c) create permanent data-loss risk on lost keys unless a Proton-style multi-method recovery UX is built, and (d) complicate dedupe (content-addressing leaks equality; per-user random keys fix that at the cost of dedupe). For a _student planner_, integrity + provider-independence matter more than confidentiality-from-the-provider; a pragmatic middle ground is optional client-side encryption of _attachment_ blobs (AES-GCM via WebCrypto, key wrapped by the account password with a recovery-phrase escrow) rather than E2EE-everything.

### 6.6 Independent backup destination / 3-2-1 for SaaS data

- **Research finding** — the 3-2-1 rule (3 copies, 2 media/domains, 1 off-site) is the standard framework; its cloud-era adaptation stresses **two administrative domains** and one copy outside the production platform ([AvePoint 2026 guide](https://www.avepoint.com/blog/backup/3-2-1-backup-rule); [Keepit](https://www.keepit.com/blog/3-2-1-backup-rule/); [Rewind's SaaS-specific framing](https://rewind.com/321-backup-rule/) — "one of which is not your SaaS provider").
- **Research finding** — under the shared-responsibility model, SaaS providers do **not** back up customer data for recovery from user error/ransomware; recycle bins (30/93-day) are limited retention, not backup; Microsoft/Google docs and the vendor-independent literature agree the customer owns data protection ([TechTarget, Feb 2026](https://www.techtarget.com/news/SaaS-shared-responsibility-model-What-vendors-dont-cover/842307/); [OpenText](https://cybersecurity.opentext.com/blog/what-is-saas-backup/)).
- **Verified fact** — Supabase's own backup story confirms the gap: Free plan has **no** database backups (Pro adds daily backups retained 7 days), and _storage_ objects have no platform-level backup at all ([Supabase pricing](https://supabase.com/pricing) — Verified fact; storage-object gap — Inference from §1.7).
- **Inference:** for StudyDesk, the "3 copies" collapse to: (1) live data in Supabase (DB + Storage), (2) the local-first copy in IndexedDB on each device, and (3) the USRS independent backup destination (ZIP archives to R2 or BYO Drive). The local-first architecture already provides copy #2, which most SaaS apps lack — the USRS backup destination exists to make copy #3 provider-independent, so a Supabase outage/account loss can't destroy recovery capability.

---

## 7. Cost modeling

### Assumptions (explicit)

| Assumption                | Value                                                                                                                                                                                                          |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Attachment volumes (live) | Light **200 MB**; Typical **1.5 GB**; Heavy **10 GB**                                                                                                                                                          |
| Versioning overhead       | ~2× live attachment volume (USRS historical versions), per USRS draft                                                                                                                                          |
| Structured-data backups   | compressed ZIP of tasks/notes/metadata: Light 5 MB, Typical 15 MB, Heavy 50 MB per snapshot; **daily** snapshot, 30-day retention ⇒ ≈ 30 × size in backup storage (Light 150 MB, Typical 450 MB, Heavy 1.5 GB) |
| Total stored              | Light ≈ **0.55 GB** (0.4 GB w/ versions + 0.15 GB backups); Typical ≈ **3.5 GB**; Heavy ≈ **21.5 GB**                                                                                                          |
| Monthly egress            | Light 0.5 GB; Typical 4 GB; Heavy 25 GB (downloads across 2–3 devices + occasional backup restore)                                                                                                             |
| Supabase paid tier floor  | $25/mo (Pro, 1 Micro compute incl. credits); storage/egress overage negligible at these volumes                                                                                                                |
| BYO Drive/OneDrive        | Files count against the student's own 15 GB (Google) / 5 GB (Microsoft) free quota; no StudyDesk-side cost                                                                                                     |
| "Free tier usable?"       | Supabase free max file size **50 MB** — StudyDesk attachments must individually fit, else free tier is unusable for that user                                                                                  |
| R2 signer                 | presigned-URL signing via a free-tier Cloudflare Worker or Supabase Edge Function — assumed $0 at StudyDesk scale (**unverified**: exact Worker free limits not checked this session)                          |

### Monthly cost table (USD, Nov 2026 list prices)

| Scenario                                  | (a) Supabase Free                             | (a) Supabase Pro                               | (b) Cloudflare R2                                                              | Firebase (Blaze, new US bucket)                                          | BYO Google Drive                                                        | BYO OneDrive                                                                                   |
| ----------------------------------------- | --------------------------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| **Light** (0.55 GB stored, 0.5 GB egress) | **$0** ✅ fits (≤1 GB; 50 MB file cap OK)     | — (don't upgrade)                              | **$0** ✅ (within 10 GB free)                                                  | n/a — Spark can't use Storage; Blaze $0 but **card required**            | **$0** (uses 0.55 GB of student's 15 GB)                                | **$0** (uses 0.55 GB of 5 GB)                                                                  |
| **Typical** (3.5 GB stored, 4 GB egress)  | ❌ exceeds 1 GB storage; egress near 5 GB cap | **$25/mo** (everything included)               | **$0** ✅ (within 10 GB free; ops ≪ 1M/10M)                                    | **$0** (within 5 GB + 100 GB/mo download) but **card on file required**  | **$0** if student's Gmail/Photos usage light (3.5 of 15 GB); else tight | ⚠️ 3.5 of 5 GB — works only with an almost-empty OneDrive                                      |
| **Heavy** (21.5 GB stored, 25 GB egress)  | ❌                                            | **$25/mo** (21.5 GB ≪ 100 GB; egress ≪ 250 GB) | **≈ $0.17/mo** (10 GB free; 11.5 × $0.015 = $0.1725; ops free) — **egress $0** | **≈ $0.43/mo** (16.5 GB over 5 GB × $0.026; download within 100 GB free) | Student needs **Google One 100 GB — $1.99/mo** (student pays)           | Student needs **Microsoft 365 Basic/Personal (100 GB–1 TB) — ≈ $1.99–$9.99/mo** (student pays) |

### Reading the table

- **Verified fact** inputs: Supabase quotas/overage rates ([pricing](https://supabase.com/pricing)), R2 rates & free tier ([R2 pricing](https://developers.cloudflare.com/r2/pricing/)), Firebase Spark restriction & quotas ([pricing](https://firebase.google.com/pricing)), Google 15 GB ([Google One](https://one.google.com/about/)), OneDrive 5 GB ([storage FAQs](https://support.microsoft.com/en-us/onedrive/microsoft-storage-faqs)).
- **Inference:** the _binding_ constraint on Supabase Free is not cost but the **1 GB storage quota and 50 MB per-file cap** — a "typical" student blows both within a semester if versions accumulate. R2's free tier (10 GB, no egress fees) comfortably hosts every scenario except heavy, and even heavy costs under $0.20/mo.
- **Inference:** BYO providers shift cost to zero on StudyDesk's ledger but to the student's own quota — and both free quotas are _shared_ with email/photos the student can't control, making "free" unreliable for the heavy scenario.
- **Research finding (unverified detail):** R2 requires a payment method to activate — friction for a free product; Supabase Free needs no card.

---

## 8. Recommended provider strategy (Recommendation)

Everything in this section is **Recommendation** (proposed direction), grounded in the verified facts above.

1. **Two-tier storage under one USRS interface.**
   - **Primary (StudyDesk-managed): Supabase Storage.** It already shares the auth stack; TUS resumable uploads (6 MB chunks, 24 h sessions, signed upload URLs) and RLS-on-`storage.objects` map directly onto row-scoped ownership. Accept the free-tier constraints (1 GB, 50 MB/file) as the free allowance, with Pro as the paid tier if StudyDesk ever charges.
   - **Independent backup destination + overflow: Cloudflare R2.** Zero egress, 10 GB free, S3 API with checksum headers and 7-day presigned URLs. Sign URLs via a minimal Edge Function/Worker (the only serverish component needed; credentials stay server-side, matching Supabase's own S3-key guidance).
2. **USRS owns recovery semantics; providers don't.** Supabase has no trash/versioning; Drive trash is user-visible/emptiable and `appDataFolder` can't be trashed; OneDrive bins vary 30/93 days and consume quota. Implement soft-delete (~30-day window), version history, and purge scheduling **in USRS metadata**, using provider trash only as a secondary net. Keep every object's SHA-256 + byte length + algorithm version in the metadata record, computed in-browser (one-shot `subtle.digest` for small files; worker-based incremental hashing above ~50 MB).
3. **BYO adapters as opt-in quota expansion.** Drive: `drive.file` (non-sensitive) + `drive.appdata` for structured-data sync; resumable sessions (1-week URIs, 256 KiB chunks). OneDrive: `Files.ReadWrite.AppFolder` for personal accounts (fallback `Files.ReadWrite`), upload sessions (320 KiB multiples, 5–10 MiB fragments, 507 as quota pre-flight). Both with auth-code + PKCE via their JS SDKs; treat refresh tokens as best-effort in a pure SPA. Clear UX warning: BYO data consumes the student's personal 15 GB / 5 GB and inherits their quota-overage failure modes.
4. **Default user journey:** start on Supabase free allowance → at ~80% quota, prompt either (a) enable BYO Drive/OneDrive for attachments, or (b) R2 overflow ($0 under 10 GB). ZIP backup destination defaults to R2, with BYO Drive as a zero-cost alternative.
5. **Skip Firebase Storage** (Blaze/card requirement is disqualifying for a student-first free product) and **defer full E2EE** (key-recovery burden + loss of transforms/search) — revisit only if a threat model demands confidentiality from the storage provider; if so, follow the Proton multi-method recovery pattern (recovery phrase + device keychain + recovery file).

---

## Sources

All accessed 2026-11-17 unless otherwise noted.

**Supabase (official)**

- Pricing: https://supabase.com/pricing
- Storage pricing: https://supabase.com/docs/guides/storage/pricing
- Billing on Supabase: https://supabase.com/docs/guides/platform/billing-on-supabase
- Bandwidth & Storage Egress: https://supabase.com/docs/guides/storage/serving/bandwidth
- Resumable uploads (TUS): https://supabase.com/docs/guides/storage/uploads/resumable-uploads
- Storage v3 resumable blog: https://supabase.com/blog/storage-v3-resumable-uploads
- Serving assets / signed URLs: https://supabase.com/docs/guides/storage/serving/downloads
- URL signing keys: https://supabase.com/docs/guides/storage/security/signing-keys
- createSignedUrl reference (Python): https://supabase.com/docs/reference/python/storage-from-createsignedurl
- Storage access control (RLS): https://supabase.com/docs/guides/storage/security/access-control
- S3 compatibility: https://supabase.com/docs/guides/storage/s3/compatibility
- S3 authentication: https://supabase.com/docs/guides/storage/s3/authentication
- Image transformations: https://supabase.com/docs/guides/storage/serving/image-transformations ; billing: https://supabase.com/docs/guides/platform/manage-your-usage/storage-image-transformations
- 500 GB uploads / cached-egress blog: https://supabase.com/blog/storage-500gb-uploads-cheaper-egress-pricing

**Cloudflare R2 (official)**

- Pricing: https://developers.cloudflare.com/r2/pricing/ (updated 2026-10-30)
- Cloudflare pricing (R2 rows): https://www.cloudflare.com/pricing.md
- R2 product page: https://www.cloudflare.com/products/r2/
- S3 get started: https://developers.cloudflare.com/r2/get-started/s3/
- S3 API compatibility: https://developers.cloudflare.com/r2/api/s3/api/
- Presigned URLs: https://developers.cloudflare.com/r2/api/s3/presigned-urls/ (updated 2026-11-12)
- CORS: https://developers.cloudflare.com/r2/buckets/cors/ (updated 2026-09-23)
- R2 calculator: https://r2-calculator.cloudflare.com/

**Firebase (official)**

- Pricing: https://firebase.google.com/pricing
- Cloud Storage web start (Blaze requirement): https://firebase.google.com/docs/storage/web/start
- Corroboration: https://stitchdb.com/blog/firebase-pricing-explained (2026-11-04); https://www.budgetforge.dev/tools/firebase-pricing-2026 (corrected 2026-09-15)

**Google Drive API (official)**

- Upload file data (resumable): https://developers.google.com/workspace/drive/api/guides/manage-uploads
- files.create reference: https://developers.google.com/drive/api/reference/rest/v3/files/create
- appDataFolder: https://developers.google.com/workspace/drive/api/guides/appdata
- Scopes: https://developers.google.com/workspace/drive/api/guides/api-specific-auth
- Usage limits / quotas: https://developers.google.com/workspace/drive/api/guides/limits
- Trash/delete: https://developers.google.com/workspace/drive/api/guides/delete
- Revisions: https://developers.google.com/workspace/drive/api/guides/manage-revisions ; overview: https://developers.google.com/drive/api/guides/change-overview
- OAuth implicit-flow warning: https://developers.google.com/identity/protocols/oauth2/javascript-implicit-flow (updated 2026-10-29)
- Authorization model comparison: https://developers.google.com/identity/oauth2/web/guides/choose-authorization-model
- Google Picker: https://developers.google.com/workspace/drive/picker/guides/web-picker
- Drive 404-under-drive.file behavior (forum, Feb 2026): https://discuss.google.dev/t/how-to-download-file-from-google-drive-with-drive-file-scope/332290
- Google One storage: https://one.google.com/about/ ; https://support.google.com/googleone/answer/9312312 ; https://support.google.com/drive/answer/6374270

**Microsoft OneDrive / Graph (official)**

- createUploadSession: https://learn.microsoft.com/en-us/graph/api/driveitem-createuploadsession?view=graph-rest-1.0
- UploadSession resource: https://learn.microsoft.com/en-us/graph/api/resources/uploadsession?view=graph-rest-1.0
- Large-file uploads via SDKs: https://learn.microsoft.com/en-us/graph/sdks/large-file-upload
- App Folder (OneDrive dev center): https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/special-folders-appfolder?view=odsp-graph-online
- App folder (Graph concept): https://learn.microsoft.com/en-us/graph/onedrive-sharepoint-appfolder
- OneDrive permission scopes: https://learn.microsoft.com/en-us/onedrive/developer/rest-api/concepts/permissions_reference?view=odsp-graph-online
- quota resource type: https://learn.microsoft.com/en-us/graph/api/resources/quota?view=graph-rest-1.0
- Microsoft storage FAQs (5 GB / recycle bin / over-quota): https://support.microsoft.com/en-us/onedrive/microsoft-storage-faqs
- Graph throttling: https://learn.microsoft.com/en-us/graph/throttling ; service-specific limits: https://learn.microsoft.com/en-us/graph/throttling-limits
- SharePoint/OneDrive throttling detail: https://learn.microsoft.com/en-us/sharepoint/dev/general-development/how-to-avoid-getting-throttled-or-blocked-in-sharepoint-online
- SharePoint/OneDrive retention & versioning (500 major versions): https://learn.microsoft.com/en-us/purview/retention-policies-sharepoint
- Version-history corroboration: https://blog.keeply.work/en/post/onedrive-version-history/ (2026-05-15); Microsoft Q&A (personal 25 versions): https://learn.microsoft.com/en-us/answers/questions/5315624/

**Cross-cutting**

- MDN SubtleCrypto.digest: https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/digest
- MDN non-cryptographic uses (file hashing): https://developer.mozilla.org/en-US/docs/Web/API/Web_Crypto_API/Non-cryptographic_uses_of_subtle_crypto
- Browser checksum engineering: https://www.media-processing-workflows.com/upload-fundamentals-browser-apis/file-api-blob-objects/computing-file-checksums-in-the-browser-with-web-crypto/ (2026-07-26); https://transloadit.com/devtips/hash-files-in-the-browser-with-web-crypto/ ; https://dev.to/gathmo/checksums-in-browser-uploads-what-they-prove-and-what-they-do-not-4af (2026-07-17)
- OAuth for browser apps (RFC 10017): https://oauth.net/2/browser-based-apps/
- restic rclone backend blog: https://restic.net/blog/2018-04-01/rclone-backend/ ; rclone serve restic: https://rclone.org/commands/rclone_serve_restic/
- restic backend architecture analysis: https://zread.ai/restic/restic/16-cloud-storage-backends ; restic+rclone operational write-up: https://stackharbor.com/en/knowledge-base/restic-rclone-backend-pattern/
- Cryptomator: https://docs.cryptomator.org/desktop/password-and-recovery-key/ ; https://docs.cryptomator.org/security/hub/ ; https://docs.cryptomator.org/security/architecture/ ; community (no online mode): https://community.cryptomator.org/t/online-encryption-decryption/17654 (2026-06-01)
- Proton: https://proton.me/blog/data-recovery-end-to-end-encryption ; https://proton.me/support/set-account-recovery-methods ; https://proton.me/support/drive-data-recovery ; https://proton.me/blog/protondrive-security
- 3-2-1 / shared responsibility: https://www.avepoint.com/blog/backup/3-2-1-backup-rule (2026-04-30); https://rewind.com/321-backup-rule/ ; https://www.keepit.com/blog/3-2-1-backup-rule/ ; https://www.techtarget.com/news/SaaS-shared-responsibility-model-What-vendors-dont-cover/842307/ (2026-02-12); https://cybersecurity.opentext.com/blog/what-is-saas-backup/ ; https://www.keepit.com/blog/shared-responsibility/ (2025-11-04)
- Supabase quota-behavior corroboration: https://axonbuild.com/blog/supabase-egress-limit/ (updated 2026-10-05); https://getcostiq.com/pricing/supabase-storage/ (checked 2026-09-20); https://www.plutonapps.com/resources/lovable-supabase-storage-quota (checked 2026-11-06)
