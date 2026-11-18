# StudyDesk Product Evolution

Working area for the Product Evolution initiative described in the master brief
(`StudyDesk.docx`, *Product Intelligence, Research & Engineering Master Brief*
v1.0, 16 Nov 2026).

**Current stage: research complete and decisions D1–D9 recorded (2026-11-18).
The architecture specification is under review; milestone M1 is not approved.
No product code has been changed for this initiative.**

## Documents

| Document | What it is | Status |
|---|---|---|
| [`architecture-baseline.md`](architecture-baseline.md) | Verified description of the system as it exists today (stack, local data model, attachment storage, sync engine, backup/recovery, constraints). Every claim tied to a file. | Complete |
| [`research/competitor-and-student-needs.md`](research/competitor-and-student-needs.md) | How 12 comparable products handle offline, storage, sync, versions and trash; recurring vs isolated student pain points; proven patterns. | Complete |
| [`research/storage-providers-and-costs.md`](research/storage-providers-and-costs.md) | Supabase Storage, Cloudflare R2, Firebase, Google Drive, OneDrive: limits, APIs, resumability, versioning, trash, scopes, and a cost model for three student profiles. | Complete |
| [`usrs-specification.md`](usrs-specification.md) | Unified Storage & Recovery System — data model, provider interface, storage policy, lifecycle, operations semantics, backup/versioning/trash, transfer pipeline, quota, security, scenarios, phasing, decisions (§12). | Decisions recorded; architecture under review |

Evidence labels are used consistently: **Verified fact** (official docs),
**User feedback** (named source type), **Research finding** (multiple
independent sources), **Inference** (reasoned conclusion), **Unverified**.

## What is being asked

**Research: reviewed.** Decisions D1–D9 were ruled on 2026-11-18 and are
recorded with their conditions in `usrs-specification.md` §12.1:

| Ruling | Decisions |
|---|---|
| Agreed | D2 (snapshots in Supabase, documented as non-independent), D3 (R2 as proposed independent destination), D7 (30-day recovery window), D8 (recovery/export never paywalled — binding) |
| Agreed provisionally, pending cost validation | D1 (500 MB live allowance), D5 (three retained versions) |
| Agreed provisionally, pending provider/student-needs research review | D9 (50 MB per-file cap) |
| Deferred / split out | D4 (E2E encryption), D6 (structured-data conflict resolution as a separate initiative) |

**Architecture: still under review.** The next sign-off is the specification
itself (§1–§11) and milestone M1 (§14). Those rulings are not authorisation to
implement: no schema migration, no storage bucket, no new dependency, and no
change to sync or backup code until M1 is approved.

## What must not break (product-owner direction, 2026-11-17)

- **Backup and recovery functionality stays working.** The ZIP archive v1
  format (manifest, per-entry SHA-256, attachments) remains the import/export
  path, and remains importable by older builds.
- **No further security changes** unless a new issue is identified. The
  security-hardening milestone closed with `742f922` (PR #33) — see
  [`../security-hardening-plan.md`](../security-hardening-plan.md).
- **Structured-data sync is out of scope** for USRS. The existing
  `study_records` + outbox design is documented in the baseline and left alone.

## Summary of the proposal in one paragraph

Files become first-class objects with stable identity, content hashes and a
*set of replicas* (device, StudyDesk cloud, later the student's own Drive or
OneDrive). Bytes move through a durable, resumable, checksum-verified queue that
is separate from structured-data sync. Supabase Storage is the managed
provider, sized as a **whole 1 GB bucket**: 500 MB of live files, 250 MB of
versions (K=3), 200 MB of gzipped daily snapshots, with automatic trimming and
pausing uploads rather than failing them. Deleting a file never deletes the
remote original; deleting from everywhere enters a 30-day, server-enforced
trash. The dashboard reports each recovery layer honestly — device-loss
protection is not the same as an independent backup, and it says so.

## Remaining questions (not blocking the documentation baseline)

- **D9 sub-question** — should BYO uploads above 50 MB (Drive/OneDrive support
  far larger files) be allowed when P4 lands, or should StudyDesk keep one
  uniform cap? The 50 MB figure is the Supabase free-plan ceiling, not a product
  choice.
- **D1/D5 validation** — the cost model exists (provider research §7); what
  remains is confirming it against observed student libraries. If real usage
  exceeds the free bucket, the choice is BYO/R2 overflow or Supabase Pro
  ($25/mo), never a smaller free tier.
- **Paid-plan stance** — whether a Supabase paid plan is acceptable at any
  point, or the free tier is a hard constraint. The design assumes
  free-tier-only and keeps the paid path open. D8 constrains what a paid tier
  may ever sell: capacity, never access to existing data.
- **D4 (E2E encryption)** — deferred by decision, not rejected. Revisit with a
  threat model covering key recovery and multi-device unlock.
- **D6 (structured-data merge)** — separate initiative. The current
  document-level last-write-wins does not meet the brief's §10 bar, but USRS
  must not touch it.
