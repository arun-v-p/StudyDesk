# StudyDesk Design System

**Status:** authoritative visual direction for new and revised StudyDesk screens.
**Implementation references:** [`src/theme.css`](../../src/theme.css),
[`TodayPage.tsx`](../../src/pages/TodayPage.tsx), and the shared components in
`src/components/ui/`.

Older visual proposals are not normative. This document records the current
direction; `src/theme.css` remains the source of implemented token values.

## Visual direction

StudyDesk uses a **hybrid** direction: the Today dashboard is a distinctive,
editorial overview of the student's day, while planning and library pages remain
practical, information-rich workspaces. The two parts share one design language;
the dashboard's composition is a reference, not a layout to copy onto every page.

- **Dark is the intended default.** Light is a supported alternative.
- **Today is the visual reference:** a clear date and progress signal lead into
  today's tasks and schedule, alongside deadlines, planned items, and pinned notes.
- **Consistency is global:** pages share semantic color roles, typography,
  spacing, borders, controls, status treatments, focus behavior, and responsive
  navigation.
- Use restrained surfaces and clear hierarchy. Avoid introducing a second,
  unrelated visual system or decorative treatment that competes with the work.

## Application shell and page composition

- The workspace uses the shared application shell, top bar, and navigation spaces:
  Today, Plan, Study, Library, and You.
- Preserve the desktop sidebar and switch to the existing compact mobile
  navigation at narrow widths.
- Give each page a clear title and task-specific content. Use shared cards and
  controls where appropriate; do not force every page into the Today dashboard's
  two-column arrangement.
- The Today reference groups tasks and the day's timetable on the primary column;
  deadlines and planned items sit alongside them. Pinned notes appear only when
  present. The greeting, date, week, task progress, and completion ring establish
  the page's daily context.

## Color and surfaces

Use semantic tokens from `src/theme.css`; do not add component-level color
constants for values that have an existing role.

| Role            | Dark      | Light     |
| --------------- | --------- | --------- |
| Page background | `#151714` | `#fafaf8` |
| Surface         | `#1b1e1a` | `#ffffff` |
| Raised surface  | `#232722` | `#ffffff` |
| Sunken surface  | `#121411` | `#f2f3f0` |
| Border          | `#303530` | `#e8e9e6` |
| Primary text    | `#ecefed` | `#171918` |
| Muted text      | `#b5bbb6` | `#626763` |
| Subtle text     | `#9aa19b` | `#6b706c` |
| Accent          | `#829cff` | `#3157d5` |

Use the shared success, warning, danger, and info tokens for status, with their
soft-background variants where appropriate. Maintain the semantic distinction
between page background, surface, raised surface, and sunken input/background
roles. Borders do most of the separation work; cards use a quiet border and no
default shadow.

## Typography, spacing, and shape

- Use the system sans-serif stack for interface text and the shared monospace
  stack for time and other tabular values.
- Use the shared type scale and Tailwind semantic text utilities; avoid tiny
  one-off text sizes.
- The spacing scale is based on `0.25rem` (4px). Prefer its multiples and the
  existing responsive layout utilities.
- Shared corner radii are 6px, 8px, and 12px; use the 12px card radius for
  standard cards.
- Use the shared motion durations and easing. Respect reduced-motion settings.

## Components and interaction

- Prefer the shared `Card`, `CardHeader`, `Chip`, `Field`, `IconButton`, `Modal`,
  `ConfirmDialog`, `Toast`, and `EmptyState` components.
- Use one shared button and form-control treatment. Status chips communicate
  meaning consistently; do not rely on color alone.
- Keep keyboard focus visible. Icon-only controls need accessible names, fields
  need labels, and touch interactions must not depend on hover.
- The implemented minimum tap target is 40px for shared controls.
- Keep feedback and recovery actions visible for destructive or data-changing
  operations.

## Implementation alignment

The design decision is dark as the initial theme. The current CSS token root is
dark, but `DEFAULT_SETTINGS.theme` is `system` and the bootstrap follows the
operating-system preference until a theme is explicitly chosen. That is an
implementation mismatch, not a change to the design decision; this documentation
cleanup does not change application behavior. The `theme.css` header's
"Precision Minimal" label is a legacy comment, not the current visual direction.
