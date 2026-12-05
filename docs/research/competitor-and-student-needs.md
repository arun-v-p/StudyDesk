# Competitor Architecture & Student Needs Research

**For:** StudyDesk Unified Storage & Recovery System (USRS) specification
**Research date:** 2026-11-18 (URLs accessed on this date unless noted)
**Scope:** web research only; no repository code modified. Companion document:
`storage-providers-and-costs.md` (2026-11-17) covers providers, APIs and pricing;
this document covers **how shipped products behave** and **what students
actually complain about**.

**Evidence standards used in this document**

- **Verified fact** — stated in official product documentation or an official
  announcement; URL cited.
- **User feedback** — reported by real users; the source type is named (App
  Store reviews, Reddit thread, vendor forum). Not treated as proof of
  prevalence.
- **Research finding** — corroborated by multiple independent sources that are
  not the vendor's own docs.
- **Inference** — my reasoned conclusion from the facts above; labelled as such.
- **Unverified** — could not be confirmed this session; said so explicitly.

A recurring theme in the sources: vendor documentation describes the _intended_
behaviour, while user reports describe the _failure_ behaviour. Both matter for
USRS, because the brief (§9.3, §10) requires StudyDesk to be honest about
failure states.

---

## 1. Competitor architectures

### 1.1 Notion — cloud-first with a bolted-on offline cache

| Aspect              | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Offline             | **Verified fact** — offline mode exists only in the desktop/mobile apps, _not_ the web app. You must explicitly download pages; sub-pages are **not** downloaded automatically. On paid plans, recently visited and favourited pages are auto-downloaded. Sharing, permission changes, embeds, forms, buttons and AI do not work offline ([Use Notion pages offline](https://www.notion.com/help/use-pages-offline)).                                                              |
| Local storage model | Cache of server state, not a local source of truth. There is no user-visible local file.                                                                                                                                                                                                                                                                                                                                                                                           |
| Sync                | Server-authoritative. Notion states that offline text edits merge automatically on reconnect, while "non-text changes (like images) sometimes need a quick review" ([Working offline guide](https://www.notion.com/help/guides/working-offline-in-notion-everything-you-need-to-know)). Merge algorithm is undocumented — **unverified**.                                                                                                                                          |
| Attachments         | Stored by Notion; uploaded files become blocks. Per-plan upload limits exist but were not verified this session — **unverified**.                                                                                                                                                                                                                                                                                                                                                  |
| Trash / versions    | **Verified fact** — deleted pages stay in Trash **30 days on every plan** (Enterprise can customise, 1 day–10 years); after permanent deletion there is a further 30-day internal retention. Page history is **7 days (Free) / 30 (Plus) / 90 (Business) / unlimited (Enterprise)** ([Delete & restore content](https://www.notion.com/help/duplicate-delete-and-restore-content), [Data retention settings](https://www.notion.com/help/guides/notions-data-retention-settings)). |
| Complaints          | **User feedback** — recurring "offline mode is not really offline" complaints in third-party guides; export/portability anxiety is a standing theme on r/Notion ("Import/Export is an absolute disaster", "Ready to switch, but scared to lock-in"). Databases reportedly loading only the first ~50 rows offline is stated by several third-party guides but **not confirmed in Notion's help centre** — treat as reported detail.                                                |

**Inference:** Notion is the clearest example of the failure mode the brief
warns about — a product that is _cloud-first with a cache_, so offline is a
degraded subset the user must pre-provision. StudyDesk's local-first model is
the opposite; USRS must not import Notion's assumption that "not downloaded"
is acceptable.

**What is worth copying:** the **30-day trash on every plan** (including free),
and the idea of an **Offline dashboard** listing exactly what is available on
this device.

### 1.2 Todoist — offline-capable apps, but unsynced work can be discarded

| Aspect           | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Offline          | **Verified fact** — add/edit/complete works offline in the mobile and desktop apps; the **web app is not offline-capable**. Reminders/push depend on the server and do not fire offline ([Use Todoist while offline](https://www.todoist.com/help/todoist/features/use-todoist-while-offline-4rbaZw)).                                                                                                                                                                                 |
| Critical warning | **Verified fact** — "Don't close Todoist, shut down your computer, log out, or clear local data before your offline changes have finished syncing, **because those changes are deleted**." The app shows a "Discard unsynced changes?" prompt ([same page](https://www.todoist.com/help/todoist/features/use-todoist-while-offline-4rbaZw); [connection troubleshooting](https://www.todoist.com/help/todoist/troubleshooting/troubleshoot-connection-issues-with-todoist-tolEv4hVS)). |
| Backup           | **Verified fact** — **daily automatic backups** are a Pro feature; users can restore a previous project state ([Get started with Todoist Pro](https://www.todoist.com/help/account-and-billing/plans/get-started-with-todoist-pro-K3fDksPPh)).                                                                                                                                                                                                                                         |
| Complaints       | **User feedback** — partial task lists and error messages while offline (r/todoist thread "Is Todoist fully capable of working offline").                                                                                                                                                                                                                                                                                                                                              |

**Inference:** Todoist gates _backups_ behind a paid tier while leaving the
data-loss risk in the free tier. That is exactly the trade-off StudyDesk should
refuse: recovery must not be a paid feature.

### 1.3 TickTick — real-time sync, offline story has reportedly regressed

- **Verified fact** — TickTick advertises real-time sync across phone, desktop,
  tablet, watch ([ticktick.com](https://ticktick.com)). Calendar/list features
  are the core product.
- **User feedback (unverified)** — a Stack Exchange answer states that "since
  2024, TickTick doesn't work anymore in offline mode: you have to connect to
  the internet to open the app, just like Todoist"
  ([softwarerecs.SE](https://softwarerecs.stackexchange.com/questions/82559/offline-todoist-alternative)).
  TickTick's own help centre did not yield an offline-mode article in this
  session's searches.
- **User feedback** — offline task creation works and syncs later, per r/ticktick
  discussion.

**Inference:** a working offline mode can silently regress across releases. Any
offline claim needs a regression test that runs in CI, not a marketing bullet.
This is directly actionable for StudyDesk (it already has a service-worker
precache and 208 tests; a "boot the app with the network disabled" test is
cheap insurance).

### 1.4 MyStudyLife — the closest direct competitor, and a cautionary tale

- **Verified fact** — still operating in 2026; free student planner across web,
  iOS and Android with rotating/block timetable support; 2025 redesign launched
  alongside a paid tier ("MSL+") ([mystudylife.com](https://mystudylife.com),
  App Store listing).
- **Research finding** — no shutdown has been announced, despite students
  asking; coverage attributes the uncertainty to "fewer updates, limited
  communication, changes in ownership"
  ([Coursicle, 2026-03-24](https://www.coursicle.com/blog/is-my-study-life-shutting-down)).
- **User feedback** — App Store reviews complain that the 2025 redesign made
  the app harder to use and that migration was rough; a 2026 round-up repeats
  "recent App Store reviews flag a 2025 redesign that caused data migration
  issues" ([Macaron, 2026](https://macaron.im/blog/best-planner-app-for-students-2026)).
- **Attachment storage** — the product is timetable/task/revision centric; no
  document library is advertised. **Inference:** it does not compete on file
  storage, so USRS is a genuine differentiator rather than a catch-up feature.

**Inference:** MyStudyLife owns the "rotating timetable" niche and validates the
academic-calendar model, but its _reliability_ reputation is now its weak point.
The lesson for StudyDesk is that a redesign which touches stored data is the
highest-risk change a study app can ship — which is why USRS migrations must be
additive and reversible (spec §11).

### 1.5 Anki — the best model for separating content from media

| Aspect      | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Local model | **Verified fact** — a profile folder holds `collection.anki2` (cards, notes, scheduling) plus a `collection.media` folder (audio/images); the manual warns not to copy or move the collection while Anki is open or it can be corrupted ([Managing files](https://docs.ankiweb.net/manual/files)).                                                                                                                                                                                         |
| Sync        | Collection sync and **media sync are separate operations** against AnkiWeb. Conflicts produce an explicit "download from AnkiWeb or upload from this device" choice rather than a silent merge.                                                                                                                                                                                                                                                                                            |
| Limits      | **Verified fact** — AnkiWeb collection limit is **100 MB compressed / 250 MB uncompressed**, media is stored separately, individual media files are capped at **100 MB**, and the FAQ states there is currently **no limit on total media size** ([AnkiWeb file-size FAQ](https://docs.ankiweb.net/faqs/are-there-limits-on-file-sizes-on-ankiweb)).                                                                                                                                       |
| Backups     | **Verified fact** — automatic backups are created every time Anki closes or syncs (30 kept by default); they include cards and scheduling but **not media**, live on the local device, and the docs explicitly say they "will not protect you if your device breaks or is stolen" — manual backups are recommended in addition ([Backups](https://docs.ankiweb.net/manual/backups), [restore FAQ](https://docs.ankiweb.net/faqs/restoring-an-automatic-backup-recovering-from-data-loss)). |
| Complaints  | **User feedback** — long-running forum threads from medical students hitting the 250 MB collection cap, splitting content across multiple AnkiWeb accounts, and asking to _pay_ for more space ("Increased AnkiWeb syncing size?", "Pricing system for increased storage limit").                                                                                                                                                                                                          |

**Inference:** Anki proves two things at once. (a) Separating small structured
data from large media is the right architecture — it is what StudyDesk already
does (localStorage metadata + IndexedDB blobs). (b) A hard cap on the _small_
part while media is unmetered produces exactly the wrong pressure: students hit
a 250 MB wall made of card text, not of the PDFs that actually consume disk.
StudyDesk must meter **bytes**, not record counts.

### 1.6 Obsidian — local-first done properly, with storage-priced history

| Aspect           | Behaviour                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Local model      | **Verified fact** — a vault is a folder of Markdown files on disk; the app is free, no account required, data "stored locally on your device, making it inaccessible to us" ([Pricing](https://obsidian.md/pricing)).                                                                                                                                                                                                                                |
| Sync             | Optional paid service, **end-to-end encrypted with AES-256** ([Obsidian Sync](https://obsidian.md/sync)). Free alternatives (iCloud/Dropbox/Git/Syncthing) are explicitly viable because the files are plain.                                                                                                                                                                                                                                        |
| Pricing / limits | **Verified fact** — Sync Standard **$4/mo** (annual): 1 vault, **1 GB** total, **5 MB** max file, **1 month** version history. Sync Plus **$8/mo**: 10 vaults, **10 GB** (expandable to 100 GB), **200 MB** max file, **12 months** history. Students/faculty get **40% off** ([Sync pricing](https://obsidian.md/sync), [Plans and storage limits](https://obsidian.md/help/Plans+and+storage+limits), [pricing FAQ](https://obsidian.md/pricing)). |
| History counting | **Verified fact** — version history **and attachments count toward the account storage limit**; attachments are retained in history for up to two weeks, so there is "no direct method to remove specific files from an existing remote vault quickly" ([Plans and storage limits](https://obsidian.md/help/Plans+and+storage+limits)).                                                                                                              |
| Recovery         | **Verified fact** — the free core plugin **File recovery** snapshots full note contents, at most one every 5 minutes by default, kept **7 days**, and the docs state plainly it "is not a complete backup solution" ([File recovery](https://obsidian.md/help/plugins/file-recovery)).                                                                                                                                                               |
| Complaints       | **User feedback** — forum thread "Add/Change Obsidian Sync plans": large/frequently edited files fill storage with version history, "**This makes Sync stop syncing**", and upgrading to Plus makes it worse because history extends to a year ([forum.obsidian.md](https://forum.obsidian.md/t/add-change-obsidian-sync-plans/103944)).                                                                                                             |

**Inference:** this is the single most relevant warning for USRS. Obsidian is a
well-run local-first product, and its most-complained-about failure is _quota
exhaustion caused by history the user did not ask for_, which then stops sync
entirely. USRS must (a) count versions and trash against quota, (b) show that
breakdown before the wall, and (c) **pause uploads without stopping the rest of
the app** — the exact behaviour the spec already proposes in §8.

### 1.7 Logseq — file-based, hosted sync as the paid layer

- **Research finding** — open-source (AGPL) outliner storing Markdown/Org files
  on disk; a database-backed mode is in beta during 2026, with community advice
  to keep backups during the transition ([logseq.com](https://logseq.com),
  [GitHub](https://github.com/logseq/logseq)).
- **User feedback** — long "Leaving Logseq" threads cite sync reliability,
  unclear pricing and the slow DB migration as reasons for leaving
  ([discuss.logseq.com](https://discuss.logseq.com/t/leaving-logseq-alternative-suggestions/34942?page=3)).
- **Inference:** a storage-engine migration (Markdown → DB) is the riskiest
  thing this category ships, and users treat it as a trust event. Reinforces the
  additive-migration requirement in the spec.

### 1.8 OneNote — server sync with a fragile local cache

- **Verified fact** — Microsoft maintains a dedicated troubleshooting path for
  sync failures, including "check the box next to Sync notebooks automatically"
  ([Fix issues when you can't sync OneNote](https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/fix-issues-when-you-can-t-sync-onenote)).
  Recovery relies on OneDrive version history / recycle bin (~30 days, per the
  provider research).
- **User feedback** — recurring reports of notebooks disappearing after cache
  corruption or signing out: "Do not sign out of OneNote. This will clear the
  local cache and lose everything" (r/OneNote); "all my notes were gone"
  (Quora); Microsoft Q&A threads on sync conflicts and missing pages.
- **Inference:** when the local store is a _cache_, clearing it is
  data-destructive and users discover this too late. USRS's rule that clearing
  the local cache never touches remote objects (spec §0.2, §5) is the direct
  antidote.

### 1.9 GoodNotes — iCloud sync as an opaque dependency

- **Verified fact** — official support documents exist for stalled iCloud sync
  and for an "App version is out of date" alert, with instructions to keep the
  app in the foreground and devices awake until syncing finishes
  ([Fix iCloud Sync](https://support.goodnotes.com/hc/en-us/articles/7353717414927-Fix-iCloud-Sync-between-iPhone-iPad-and-Mac),
  [Troubleshoot iCloud Sync](https://support.goodnotes.com/hc/en-us/articles/7352796404495-Troubleshoot-iCloud-Sync-issues-in-Goodnotes),
  [App version alert](https://support.goodnotes.com/hc/en-us/articles/7353226512911-Fix-an-iCloud-Sync-App-Version-Is-Out-of-Date-Alert)).
- **User feedback** — r/GoodNotes threads such as "PLEASE HELP! My iCloud won't
  sync and I've lost so much data" and "Goodnotes not able to sync with iCloud";
  the recurring fix is delete-and-reinstall, which users fear.
- **Inference:** students accept a provider-backed sync only if the app can tell
  them _what_ is unsynced. "Sync spinner never resolves" is the complaint; "3
  items waiting to upload, retrying in 2 min" is the fix.

### 1.10 Evernote — the reference case for free-tier erosion

- **Verified fact** — free plan is capped at **50 notes, 1 notebook, 1 device,
  200 attachments, 1 GB monthly uploads**; the cap was announced in 2023 with a
  promise that existing over-limit users could still "view, edit, export, share,
  and delete" ([Compare plans](https://evernote.com/compare-plans),
  [Evernote blog, 2023-11-29](https://evernote.com/blog/evernote-free-note-limits)).
- **Research finding** — 2026 pricing is roughly **$99/yr (Starter)** and
  **$249.99/yr (Advanced)**, with multiple independent write-ups documenting
  successive increases ([Evernote pricing history](https://harbor.my/blog/evernote-price-history),
  [TidBITS discussion](https://talk.tidbits.com/t/evernote-2026-price-tiers-floored-me/33792)).
- **User feedback** — long-time users describe feeling "hooked" then repriced;
  export (ENEX, in batches) is the escape route people actually use.
- **Inference:** the ethical pattern worth copying is _read-only, never
  delete, always exportable_ on lapse. The anti-pattern is a free tier so small
  it functions as a trial while the marketing says "free".

### 1.11 Zotero — the closest analogue to StudyDesk's actual file problem

- **Verified fact** — metadata sync is **free and unlimited**; _file_ sync is
  metered: **300 MB free**, 2 GB $20/yr, 6 GB $60/yr, unlimited $120/yr
  ([Zotero Storage](https://www.zotero.org/storage), [Individual file storage](https://www.zotero.org/support/individual_storage)).
- **Verified fact** — file sync can be pointed at a user-supplied **WebDAV**
  server instead of Zotero Storage ([Cornell LibGuides](https://guides.library.cornell.edu/zotero/sync)).
- **User feedback** — the 300 MB cap is a perennial forum topic; the standard
  advice is either pay, use WebDAV, or turn file sync off and keep PDFs local
  ([Zotero forums](https://forums.zotero.org/discussion/107686/300mb-storage-limit)).
- **Inference:** this is the strongest external validation of the USRS shape:
  split cheap structured data (free, unlimited) from expensive binary files
  (metered), and always offer a **bring-your-own destination** so the cap is a
  choice rather than a hostage situation. A 300 MB free file tier is accepted
  by researchers because the escape hatch exists.

### 1.12 Google Drive / Workspace — the storage substrate students already have

- **Verified fact** — Drive trash auto-deletes after **30 days** (policy since
  2020-10-13); Workspace admins can restore for **25 days** after permanent
  deletion ([Workspace Updates](https://workspaceupdates.googleblog.com/2020/09/drive-trash-auto-delete-30-days.html),
  [Recover deleted files](https://knowledge.workspace.google.com/admin/drive/recover-deleted-files-and-folders-for-drive-users)).
- **Research finding** — items in Trash **still count toward quota** until the
  trash is emptied or the 30 days elapse.
- **Verified fact** — Google Workspace for Education has a **100 TB pooled
  baseline** and service impact begins when an org exceeds it
  ([Google Workspace Help](https://knowledge.workspace.google.com/admin/getting-started/editions/overview-of-google-workspace-for-education-storage)).
- **Research finding** — universities have responded by imposing per-student
  quotas: Morgan State allocates **25 GB** to new students and stops adjusting
  overages after Fall 2025 ([Morgan State IT](https://www.morgan.edu/information-technology/about/google-workspace-storage-changes));
  Miami University enforced role-based quotas from Spring 2024
  ([Miami OH](https://miamioh.edu/it-services/initiatives-projects/google-storage/index.html));
  UCLA ran a "over quota storage reduction campaign" Nov 2025–Mar 2026
  ([UCLA DTS](https://dts.ucla.edu/products-services/collaboration-tools/google-workspace)).
- **Inference** — a student's "free 15 GB Drive" is not a stable assumption:
  institutional accounts get cut, and personal accounts are shared with Gmail
  and Photos. USRS should treat BYO Drive as a _convenience_, never as the
  durability guarantee.
- Google Classroom is an assignment-distribution layer over Drive; assignment
  files therefore draw on institutional pooled storage. This specific behaviour
  was **not verified** this session — treat the mechanism as inference, the
  pooled-storage model as verified.

---

## 2. Recurring student pain points

Ranked by strength of evidence. "Recurring" = the same complaint appears across
multiple independent products, vendors and years.

### 2.1 Recurring (multiple independent sources)

**P1 — Sync that stalls with no diagnosable cause.**
GoodNotes ships troubleshooting docs for it; OneNote ships troubleshooting docs
for it; Notion's offline mode is defined by what it _cannot_ do; Logseq users
cite sync as a reason to leave. The complaint is rarely "sync failed" — it is
"**I cannot tell whether my work is safe**". Spec §7 (per-file status) and §6
(verified-backup reporting) target this directly.

**P2 — Local-cache clearing destroying the only copy.**
Todoist's official warning that closing the app before sync "deletes" offline
changes; OneNote users warned never to sign out because it clears the cache;
GoodNotes users reinstalling to fix sync and fearing loss. Cause is always the
same architectural choice: the device holds a _cache_, not a copy.

**P3 — Hitting a storage cap mid-semester, at the worst possible time.**
Anki's 250 MB collection cap (medical students splitting decks across
accounts); Zotero's 300 MB file cap; Obsidian's 1 GB with history counted; the
university Drive quota cuts of 2024–2026. The recurring emotion is _surprise_:
the limit was not visible until it blocked an upload.

**P4 — "Offline" that is not offline.**
Notion (must pre-download pages; web app excluded), Todoist (web app excluded),
TickTick (reported regression). Students plan for trains, flights and exam halls
with no signal; a claim of offline support that fails there is worse than no
claim.

**P5 — Paywall resentment and lock-in fear.**
Evernote's 50-note free tier and successive price rises; Notion export threads;
Logseq pricing ambiguity. The fear is not paying — it is that **leaving will
cost the archive**.

**P6 — Free tiers that shrink after adoption.**
Google removed unlimited education storage; Evernote shrank free from unlimited
to 50 notes in 2023. Anything built on a third party's free allowance inherits
that risk, which is why USRS needs provider abstraction (spec §2) rather than a
single hard dependency.

### 2.2 Isolated (single product, single period — noted, not generalised)

- MyStudyLife 2025 redesign / migration complaints. **User feedback**, one
  product, one release cycle.
- TickTick offline regression "since 2024". **User feedback**, single source,
  **unverified**.
- Logseq DB-mode transition anxiety. **User feedback**, ongoing beta.

**Inference:** the isolated cases cluster around _migrations that touch stored
data_. That is the risk USRS's additive-migration + rollback requirement exists
to contain.

---

## 3. Proven patterns and what StudyDesk can learn

Each pattern is something shipped products do, with the evidence for why it
works and the concrete consequence for USRS.

**3.1 Split structured data from bulk files.**
_Evidence:_ Anki syncs the collection and media separately, with separate
limits; Zotero syncs metadata free/unlimited and files against a quota
(§1.5, §1.11); Obsidian syncs notes but caps file sizes and history.
_Works for StudyDesk:_ already the architecture (localStorage documents +
IndexedDB blobs). USRS must keep two queues and two quotas — never one combined
"sync everything" operation.

**3.2 Content-addressed, immutable objects.**
_Evidence:_ Anki's media folder is addressed by filename hash; restic/rclone
content-addressed backends (see provider research §6.2); provider docs
recommend checksums.
_Works for StudyDesk:_ storing objects under `…/<sha256>` makes retries
idempotent, dedupe free, and "restore old version" a pointer change.

**3.3 A 30-day trash is the industry norm students already understand.**
_Evidence:_ Notion 30 days on every plan; Google Drive 30 days (auto-delete
since 2020); OneDrive recycle bin ~30 days (provider research §5.4).
_Works for StudyDesk:_ validates the brief's 30-day proposal (D7) — matching
the mental model of Drive/OneDrive costs nothing and needs no explanation.

**3.4 Automatic local snapshots with bounded retention.**
_Evidence:_ Obsidian snapshots every ≥5 min, kept 7 days, free; Anki keeps 30
automatic backups, created on close/sync.
_Works for StudyDesk:_ cheap first line of defence against accidental edits and
corrupt writes, and it can reuse the existing envelope/archive code. Both
vendors explicitly warn it is _not_ a backup — same wording USRS should use.

**3.5 Never silently discard unsynced work — say what is pending.**
_Evidence:_ Todoist warns before discarding unsynced changes; Anki forces an
explicit download-vs-upload choice on conflict.
_Works for StudyDesk:_ the existing outbox is already durable; USRS must extend
the same courtesy to file queue entries and surface a count in the UI.

**3.6 Count everything honestly — trash, versions, and caches.**
_Evidence:_ Drive counts trashed files against quota; Obsidian counts version
history and attachments, which is precisely what makes sync stop for heavy
users.
_Works for StudyDesk:_ the quota UI must break down **live files / versions /
trash / snapshots** before the wall, and pause cleanly at the wall.

**3.7 Read-only on lapse, never delete, always exportable.**
_Evidence:_ Evernote's stated policy for over-limit free users (view, edit,
export, share, delete — but no new notes).
_Works for StudyDesk:_ defines the ethical floor for a future paid tier, and is
already compatible with the preserved ZIP export.

**3.8 Resumable, chunked uploads.**
_Evidence:_ Supabase TUS (6 MB chunks, 24 h session), Google Drive resumable
sessions (256 KiB multiples, ~1 week), OneDrive upload sessions (320 KiB
multiples, 5–10 MiB fragments) — provider research §1.2, §4.3, §5.1.
_Works for StudyDesk:_ a student on campus Wi-Fi uploading a 40 MB scan will
interrupt it. Resume is the difference between "it worked" and "it never
finishes".

**3.9 The escape hatch is what makes a limit acceptable.**
_Evidence:_ Zotero's 300 MB free tier is tolerated because WebDAV exists;
Obsidian's plain files can be synced by Dropbox/Git for free.
_Works for StudyDesk:_ BYO Drive/OneDrive is not a nice-to-have; it is the
feature that makes the free allowance defensible.

**3.10 Local-first is a gradient, not a binary.**
_Evidence:_ Ink & Switch's seven ideals (2019) — no spinners, work not trapped
on one device, network optional, collaboration, longevity, privacy, ownership
([essay](https://www.inkandswitch.com/essay/local-first)); Kleppmann has since
described the ideals as "a gradient rather than a strict checklist" (Local-First
Conf 2024, per [Wikipedia](https://en.wikipedia.org/wiki/Local-first_software)).
_Works for StudyDesk:_ a centralized Supabase backend is acceptable _provided_
local data is primary, the network is optional, and export is always possible —
which is the position the spec already takes.

---

## 4. Opportunities for StudyDesk USRS

**Inference**, grounded in the above. Each is a candidate for the roadmap, not
an approved decision.

1. **Own the "files never trapped" promise.** No competitor in the study-app
   niche combines (a) local-first structured data, (b) metered but movable
   file storage, and (c) a plain ZIP export with checksums. Zotero has the
   storage model without the planner; MyStudyLife has the planner without
   storage. This is the gap.
2. **Show the offline truth.** A per-file "available on this device / cloud
   only / pinned" badge plus a device-level summary beats Notion's pre-download
   ritual and answers P4 directly.
3. **Make quota legible before it bites.** Breakdown of live/versions/trash,
   projected days-until-full from recent upload rate, and a one-click "free up
   space without deleting" (clear cache, drop old versions). This is the
   precise fix for Obsidian's most-complained-about failure.
4. **Let the student's own drive be the overflow, not the guarantee.** BYO
   Drive/OneDrive as an _additional replica_ with per-replica status, so an
   institutional quota cut (P6, §1.12) degrades gracefully.
5. **Guarantee recovery is never paywalled.** Todoist puts backups behind Pro;
   StudyDesk should keep trash, versions and daily snapshots in the free tier —
   a differentiator that costs little at this scale and is easy to state.
6. **Explicit conflict choice for files, never silent overwrite.** Two devices
   uploading different bytes for the same logical file create two versions with
   a "keep both / keep this one" choice; content addressing makes this cheap and
   satisfies the brief's §10 prohibition on silent overwrites.
7. **A migration promise.** Publish, in-app: additive schema changes, v1 ZIP
   always importable, no silent data rewrites. This is the trust asset that
   MyStudyLife and Logseq damaged.
8. **Regression-test offline every release.** A CI check that boots the built
   app with the network blocked and asserts the ten collections render is the
   cheapest defence against TickTick's reported regression.

---

## Sources

All accessed 2026-11-18 unless noted.

**Vendor documentation (verified facts)**

- Notion — Use pages offline: https://www.notion.com/help/use-pages-offline
- Notion — Working offline guide: https://www.notion.com/help/guides/working-offline-in-notion-everything-you-need-to-know
- Notion — Delete & restore content: https://www.notion.com/help/duplicate-delete-and-restore-content
- Notion — Data retention settings: https://www.notion.com/help/guides/notions-data-retention-settings
- Todoist — Use Todoist while offline: https://www.todoist.com/help/todoist/features/use-todoist-while-offline-4rbaZw
- Todoist — Connection troubleshooting: https://www.todoist.com/help/todoist/troubleshooting/troubleshoot-connection-issues-with-todoist-tolEv4hVS
- Todoist — Pro features (daily backups): https://www.todoist.com/help/account-and-billing/plans/get-started-with-todoist-pro-K3fDksPPh
- Anki — Managing files: https://docs.ankiweb.net/manual/files
- Anki — AnkiWeb file-size FAQ: https://docs.ankiweb.net/faqs/are-there-limits-on-file-sizes-on-ankiweb
- Anki — Backups: https://docs.ankiweb.net/manual/backups
- Anki — Restoring an automatic backup: https://docs.ankiweb.net/faqs/restoring-an-automatic-backup-recovering-from-data-loss
- Obsidian — Sync: https://obsidian.md/sync
- Obsidian — Plans and storage limits: https://obsidian.md/help/Plans+and+storage+limits
- Obsidian — Pricing: https://obsidian.md/pricing
- Obsidian — File recovery: https://obsidian.md/help/plugins/file-recovery
- OneNote — Fix sync issues: https://support.microsoft.com/en-us/onenote/onenote-help-and-learning/fix-issues-when-you-can-t-sync-onenote
- GoodNotes — Fix iCloud Sync: https://support.goodnotes.com/hc/en-us/articles/7353717414927-Fix-iCloud-Sync-between-iPhone-iPad-and-Mac
- GoodNotes — Troubleshoot iCloud Sync: https://support.goodnotes.com/hc/en-us/articles/7352796404495-Troubleshoot-iCloud-Sync-issues-in-Goodnotes
- GoodNotes — App version alert: https://support.goodnotes.com/hc/en-us/articles/7353226512911-Fix-an-iCloud-Sync-App-Version-Is-Out-of-Date-Alert
- Evernote — Compare plans: https://evernote.com/compare-plans
- Evernote — Free note limits announcement (2023-11-29): https://evernote.com/blog/evernote-free-note-limits
- Zotero — Storage: https://www.zotero.org/storage
- Zotero — Individual file storage: https://www.zotero.org/support/individual_storage
- Google — Drive trash 30-day policy: https://workspaceupdates.googleblog.com/2020/09/drive-trash-auto-delete-30-days.html
- Google — Recover deleted Drive files (admin, 25 days): https://knowledge.workspace.google.com/admin/drive/recover-deleted-files-and-folders-for-drive-users
- Google — Workspace for Education storage overview: https://knowledge.workspace.google.com/admin/getting-started/editions/overview-of-google-workspace-for-education-storage
- MyStudyLife: https://mystudylife.com ; App Store: https://apps.apple.com/us/app/my-study-life-school-planner/id910639339
- Logseq: https://logseq.com ; https://github.com/logseq/logseq
- Ink & Switch — Local-first software: https://www.inkandswitch.com/essay/local-first ; paper: https://martin.kleppmann.com/papers/local-first.pdf

**Institutional / secondary (research findings)**

- Morgan State — Google Workspace storage changes: https://www.morgan.edu/information-technology/about/google-workspace-storage-changes
- Miami University — Google storage quotas: https://miamioh.edu/it-services/initiatives-projects/google-storage/index.html
- UCLA — Google Workspace service adjustments: https://dts.ucla.edu/products-services/collaboration-tools/google-workspace
- Cornell — Zotero sync/WebDAV: https://guides.library.cornell.edu/zotero/sync
- Coursicle — "Is MyStudyLife shutting down?" (2026-03-24): https://www.coursicle.com/blog/is-my-study-life-shutting-down
- Macaron — 2026 student planner round-up: https://macaron.im/blog/best-planner-app-for-students-2026
- Evernote pricing history (2026): https://harbor.my/blog/evernote-price-history
- TidBITS Talk — Evernote 2026 pricing: https://talk.tidbits.com/t/evernote-2026-price-tiers-floored-me/33792
- Wikipedia — Local-first software (Kleppmann 2024 "gradient" remark): https://en.wikipedia.org/wiki/Local-first_software

**User feedback (source type named in text)**

- r/Notion — export/lock-in threads: https://www.reddit.com/r/Notion/comments/1tcacbh/ ; https://www.reddit.com/r/Notion/comments/kxthjd/ ; https://www.reddit.com/r/Notion/comments/1ndedvc/
- r/todoist — offline capability: https://www.reddit.com/r/todoist/comments/1i0v2ie/
- r/ticktick — offline task creation: https://www.reddit.com/r/ticktick/comments/y74tvm/
- Stack Exchange — TickTick offline report (2024): https://softwarerecs.stackexchange.com/questions/82559/offline-todoist-alternative
- Anki Forums — AnkiWeb size limits: https://forums.ankiweb.net/t/increased-ankiweb-syncing-size/68364 ; https://forums.ankiweb.net/t/pricing-system-for-increased-storage-limit/65780 ; https://forums.ankiweb.net/t/anki-collection-nearing-the-100mb-size-limit/41353
- Obsidian Forum — Sync storage/version-history cap: https://forum.obsidian.md/t/add-change-obsidian-sync-plans/103944
- Logseq Forum — leaving Logseq: https://discuss.logseq.com/t/leaving-logseq-alternative-suggestions/34942?page=3
- r/OneNote — cache/sign-out loss: https://www.reddit.com/r/OneNote/comments/15sml4q/
- Microsoft Q&A — OneNote sync issues: https://learn.microsoft.com/en-us/answers/questions/5790534/sync-issues-with-onenote
- r/GoodNotes — iCloud sync/data loss: https://www.reddit.com/r/GoodNotes/comments/107ozfa/ ; https://www.reddit.com/r/GoodNotes/comments/16ep6fr/
- Zotero Forums — 300 MB limit: https://forums.zotero.org/discussion/107686/300mb-storage-limit
