# StudyDesk Coding-Agent Guide

Use this guide when planning or implementing changes with a coding agent. Follow
the current product, architecture, and design documents linked below; do not
treat an old roadmap or proposal as an approved backlog.

## Current product and implementation boundaries

- StudyDesk is a local-first study planner. An authenticated Supabase session is
  required to open the workspace. Signed-in profiles are isolated in browser
  storage; supported planner data and Study Materials metadata can sync.
- Study Materials attachment bytes remain local. The [USRS specification](../architecture/usrs-specification.md)
  is approved in principle, but M1 is not approved. Do not apply a draft
  migration, create a bucket, add a dependency, or change sync or backup for
  USRS without separate explicit approval.
- Preserve user data and backward compatibility. Never silently discard,
  overwrite, or upload legacy unscoped local data without explicit consent.
- Calendar day keys and scheduled times use local calendar semantics. Use
  `src/lib/dates.ts`; do not convert date-only values through UTC.
- Follow the [design system](../design/design-system.md). The Today dashboard
  is the visual reference; shared tokens and components apply across pages.
- Current behavior is described in the [architecture baseline](../architecture/architecture-baseline.md).
  Setup and provider-dashboard steps are in [`supabase/README.md`](../../supabase/README.md).

## Writing a good task

Give an agent one outcome-focused task. Include:

1. The user problem and desired result.
2. The pages, data models, or integrations in scope.
3. Observable acceptance criteria, including failure and empty states.
4. Data, privacy, compatibility, and accessibility constraints.
5. The tests and verification expected.

Avoid broad requests such as “make it better” or “fix the whole app.”

### Task template

```md
You are working in the StudyDesk repository.

## Goal

[One sentence describing the student-facing result.]

## User problem

[What is confusing, difficult, or failing?]

## Required behavior

- [Observable behavior]
- [Validation, error, and recovery behavior]

## Acceptance criteria

- [ ] [User-visible result]
- [ ] [Persistence or data-safety result]
- [ ] [Keyboard, screen-reader, and mobile result]
- [ ] Tests cover the changed behavior and relevant regression.
- [ ] Local quality checks pass.

## Constraints

- Preserve existing user data and unrelated work.
- Do not add services, migrations, sharing, or external data flows without approval.
- Follow the design system and existing component patterns.
- Use local date/time semantics.

## Deliverable

Implement the agreed scope, run verification, and report files changed,
checks run, and any remaining limitations.
```

## Implementation workflow

1. Inspect the relevant implementation, tests, and current documentation.
2. State a brief plan when the change has multiple steps or meaningful risk.
3. Make the smallest change that meets the agreed criteria.
4. Add focused tests for the behavior or regression.
5. Run `npm run ci` (lint, format check, typecheck, tests, and build).
6. For deployment-related changes, also verify the applicable workflow checks;
   local `npm run ci` does not replace production configuration, CSP, or
   post-build secret checks.
7. Report exact commands and results. Do not claim full CI success unless the
   full relevant workflow passed.

## Approval boundaries

Get explicit approval before an agent:

- changes a persisted schema, applies a Supabase migration, or changes provider
  dashboard settings;
- adds or changes authentication, cloud storage, analytics, AI APIs, payments,
  or third-party data sharing;
- uploads student files or changes backup, restore, deletion, or account
  lifecycle behavior;
- changes deployment permissions, secrets, or production configuration.

Do not treat approval of an architecture or a written proposal as approval to
implement it. Keep proposed features clearly separate from shipped behavior.
