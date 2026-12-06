import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../src/App';
import { SEED_KEYS, loadSampleTerm } from '../src/store/seed';

const auth = vi.hoisted(() => ({
  callback: null as
    ((event: string, session: { user: { id: string; email: string } } | null) => void) | null,
  session: { user: { id: 'app-test-user', email: 'student@example.test' } },
}));

vi.mock('../src/lib/supabase', () => ({
  isSupabaseConfigured: true,
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: auth.session }, error: null })),
      onAuthStateChange: vi.fn((callback: typeof auth.callback) => {
        auth.callback = callback;
        callback?.('INITIAL_SESSION', auth.session);
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
    },
  },
}));

// App-level interaction tests exercise many components and can exceed Vitest's 5 s default under parallel CI load.
vi.setConfig({ testTimeout: 15_000 });

beforeEach(() => {
  localStorage.clear();
  window.history.replaceState({}, '', '/');
});

/**
 * Integration coverage for defects the audit found in the shipped build:
 * no error boundary, no routing, hover-only actions, unnamed icon buttons and
 * a bare-sentence first-run screen.
 */
// Route pages are intentionally code-split. On a saturated CI runner a cold
// dynamic import can take longer than Testing Library's 1 s default even though
// the UI is correct; use one explicit, bounded route-load allowance instead of
// making individual tests flaky.
const ROUTE_LOAD_TIMEOUT = 10_000;
const h1 = (name: RegExp | string) =>
  screen.findByRole('heading', { level: 1, name }, { timeout: ROUTE_LOAD_TIMEOUT });

describe('App shell', () => {
  it('renders the shell and navigates by route', async () => {
    const user = userEvent.setup();
    render(<App />);
    await h1(/^today$/i);

    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
        name: /^library/i,
      }),
    );
    // The Notes route is lazy, so wait for the chunk.
    await h1(/^notes$/i);
    expect(window.location.pathname).toBe('/notes');
  });

  it('exposes five mobile spaces and keeps secondary destinations in the desktop rail', async () => {
    render(<App />);
    await h1(/^today$/i);

    const mobileNav = within(screen.getByRole('navigation', { name: 'Primary navigation' }));
    for (const [label, path] of [
      ['Today', '/today'],
      ['Plan', '/calendar'],
      ['Study', '/timer'],
      ['Library', '/notes'],
      ['You', '/settings'],
    ]) {
      expect(mobileNav.getByRole('link', { name: label })).toHaveAttribute('href', path);
    }

    const desktopNav = within(screen.getByRole('navigation', { name: 'Main' }));
    for (const label of [
      'Deadlines',
      'Timetable',
      'Exam Timetable',
      'Revision Plans',
      'Study Materials',
    ]) {
      expect(
        desktopNav.getByRole('link', { name: new RegExp(`^${label}`, 'i') }),
      ).toBeInTheDocument();
    }
  });

  it('links to both legal pages from the shared layout and explains important limits', async () => {
    const user = userEvent.setup();
    render(<App />);
    await h1(/^today$/i);

    const footer = screen.getByRole('contentinfo');
    await user.click(within(footer).getByRole('link', { name: 'Privacy Policy' }));
    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: 'Privacy Policy' },
        { timeout: ROUTE_LOAD_TIMEOUT },
      ),
    ).toBeVisible();
    expect(window.location.pathname).toBe('/privacy');
    expect(
      screen.getByText(
        /offers passwordless email sign-in links and Google OAuth through Supabase/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/an account is required to access its workspace/i)).toBeInTheDocument();
    expect(screen.getByText(/does not implement email\/password sign-in/i)).toBeInTheDocument();
    expect(screen.getByText(/does not provide anonymous or guest access/i)).toBeInTheDocument();
    expect(screen.getByText(/no user-facing account deletion/i)).toBeInTheDocument();
    expect(screen.getByText(/does not sign you out or clear Supabase/i)).toBeInTheDocument();
    expect(screen.getByText(/integrity checks, not encryption/i)).toBeInTheDocument();
    expect(screen.getByText(/operated by Arun V P, an individual developer/i)).toBeInTheDocument();
    expect(screen.getByText(/intended for users worldwide/i)).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'vparun.work@gmail.com' })[0]).toHaveAttribute(
      'href',
      'mailto:vparun.work@gmail.com',
    );
    expect(screen.getByText(/Effective date: 5 December 2026/i)).toBeInTheDocument();

    await user.click(
      within(screen.getByRole('contentinfo')).getByRole('link', {
        name: 'Terms of Service',
      }),
    );
    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: 'Terms of Service' },
        { timeout: ROUTE_LOAD_TIMEOUT },
      ),
    ).toBeVisible();
    expect(window.location.pathname).toBe('/terms');
    expect(screen.getByRole('heading', { name: 'Governing law' })).toBeInTheDocument();
    expect(screen.getByText(/applicable Indian law, with Kerala, India/i)).toBeInTheDocument();
    expect(screen.getByText(/intended for users worldwide/i)).toBeInTheDocument();
    expect(screen.getByText(/not presented as a registered company/i)).toBeInTheDocument();
    expect(
      screen.getByText(/account and authenticated session are required to access the workspace/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/outstanding|must be supplied|not established/i),
    ).not.toBeInTheDocument();
  });

  it('loads a policy route directly beneath the GitHub Pages base path', async () => {
    window.history.replaceState({}, '', '/StudyDesk/privacy');
    render(<App basename="/StudyDesk/" />);

    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: 'Privacy Policy' },
        { timeout: ROUTE_LOAD_TIMEOUT },
      ),
    ).toBeVisible();
    expect(window.location.pathname).toBe('/StudyDesk/privacy');
  });

  it('marks the active nav item with aria-current', async () => {
    const user = userEvent.setup();
    render(<App />);
    await h1(/^today$/i);
    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
        name: /^deadlines/i,
      }),
    );
    await h1(/^deadlines$/i);
    expect(screen.getByRole('link', { name: /^deadlines/i })).toHaveAttribute(
      'aria-current',
      'page',
    );
    for (const todayLink of screen.getAllByRole('link', { name: /^today$/i })) {
      expect(todayLink).not.toHaveAttribute('aria-current');
    }
  });

  it('shows completed tasks and lets the user reopen one', async () => {
    const user = userEvent.setup();
    render(<App />);
    await h1(/^today$/i);

    await user.type(screen.getByRole('textbox', { name: 'New task' }), 'Reopen me');
    await user.click(screen.getByRole('button', { name: 'Add task' }));
    await user.click(screen.getByRole('checkbox', { name: 'Mark “Reopen me” as done' }));

    await user.click(screen.getByText('Completed tasks (1)'));
    expect(screen.getByRole('button', { name: 'Reopen' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reopen' }));
    expect(screen.getByRole('checkbox', { name: 'Mark “Reopen me” as done' })).toBeInTheDocument();
  });

  it('shows a first-run empty state with a call to action, not a bare sentence', async () => {
    render(<App />);
    await h1(/^today$/i);
    expect(await screen.findByRole('heading', { name: /your day is clear/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /add a deadline/i })).toBeInTheDocument();
    // The exact strings the live build shows today.
    expect(screen.queryByText(/no pending tasks\. add one above\./i)).not.toBeInTheDocument();
  });

  it('gives every icon-only button an accessible name', async () => {
    render(<App />);
    await h1(/^today$/i);
    const unnamed = screen
      .getAllByRole('button')
      .filter(
        (b) => b.querySelector('svg') && !b.textContent?.trim() && !b.getAttribute('aria-label'),
      );
    expect(unnamed.map((b) => b.outerHTML.slice(0, 80))).toEqual([]);
  });

  it('never suppresses the focus ring with focus:outline-none', async () => {
    // The audited build applied this to 19 inputs, breaking keyboard navigation.
    render(<App />);
    await h1(/^today$/i);
    for (const el of document.querySelectorAll('input, textarea, select, button, a')) {
      expect(el.className, el.outerHTML.slice(0, 90)).not.toMatch(/focus:outline-none/);
    }
  });

  it('labels every form control with a real <label>', async () => {
    render(<App />);
    await h1(/^today$/i);
    for (const el of document.querySelectorAll('input, textarea, select')) {
      const id = el.getAttribute('id');
      const label =
        el.getAttribute('aria-label') || (id && document.querySelector(`label[for="${id}"]`));
      expect(label, el.outerHTML.slice(0, 90)).toBeTruthy();
    }
  });
});

describe('data seeding', () => {
  it('populates every panel from the sample term', async () => {
    loadSampleTerm('replace', true);
    const user = userEvent.setup();
    render(<App />);
    await h1(/^today$/i);

    expect(screen.queryByText(/no classes scheduled/i)).not.toBeInTheDocument();
    const classes = screen.getAllByText(
      /thermodynamics|linear algebra|study group|materials science/i,
    );
    expect(classes.length).toBeGreaterThan(0);

    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
        name: /^deadlines/i,
      }),
    );
    await h1(/^deadlines$/i);
    // Every urgency group renders, which is impossible on an empty store.
    expect(await screen.findByRole('heading', { name: /^overdue/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^due today/i })).toBeInTheDocument();
  });

  it('survives malformed localStorage that white-screened the shipped build', async () => {
    // §2.2: 9 of 12 malformed payloads blanked the deployed bundle permanently.
    for (const key of Object.values(SEED_KEYS)) localStorage.setItem(key, '{}');
    localStorage.setItem('studydesk.notes', 'null');
    localStorage.setItem('studydesk.tasks', '[{"id":"t1","title":"x","completed":fal');

    expect(() => render(<App />)).not.toThrow();
    await h1(/^today$/i);
    // RTL mounts into its own container rather than #root, so assert on the body.
    expect(document.body.textContent?.trim().length ?? 0).toBeGreaterThan(20);
  });
});

describe('timetable rendering', () => {
  it('renders the classes the shipped grid hid', async () => {
    loadSampleTerm('replace', true);
    const user = userEvent.setup();
    render(<App />);
    await h1(/^today$/i);

    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
        name: /^timetable/i,
      }),
    );
    const grid = await screen.findByLabelText(
      /weekly class timetable/i,
      {},
      { timeout: ROUTE_LOAD_TIMEOUT },
    );

    const labels = Array.from(grid.querySelectorAll('[aria-label]')).map(
      (b) => b.getAttribute('aria-label') ?? '',
    );
    expect(labels.some((l) => l.includes('09:30'))).toBe(true); // half-hour start
    expect(labels.some((l) => l.includes('11:00 to 13:00'))).toBe(true); // multi-hour span
    expect(labels.some((l) => l.includes('07:30'))).toBe(true); // before the old 08:00 window
    expect(labels.some((l) => l.includes('20:30'))).toBe(true); // after the old 20:00 window
    // Overlapping pair both reachable — the old `find()` made the second invisible.
    expect(labels.filter((l) => l.includes('Thermodynamics')).length).toBeGreaterThanOrEqual(2);
  });

  describe('notes preview', () => {
    it('opens a read-only preview from the note card while keeping edit separate', async () => {
      loadSampleTerm('replace', true);
      const user = userEvent.setup();
      render(<App />);
      await h1(/^today$/i);
      await user.click(
        within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
          name: /^library/i,
        }),
      );
      await h1(/^notes$/i);

      const title = 'Carnot cycle — key relations';
      await user.click(screen.getByRole('heading', { name: title }));
      const preview = await screen.findByRole('dialog', { name: title });
      expect(
        within(preview).getByText(/efficiency depends only on the reservoir temperatures/i),
      ).toBeInTheDocument();
      expect(within(preview).getByText(/Created/i)).toBeInTheDocument();

      await user.click(screen.getByRole('button', { name: /^edit$/i }));
      expect(await screen.findByRole('dialog', { name: /edit note/i })).toBeInTheDocument();
      expect(screen.getByRole('textbox', { name: /title/i })).toHaveValue(title);
    });

    describe('focus timer controls', () => {
      it('shows the notification capability state and a sound test control', async () => {
        const user = userEvent.setup();
        render(<App />);
        await h1(/^today$/i);
        await user.click(
          within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
            name: 'Study',
          }),
        );
        await h1(/^focus timer$/i);

        expect(screen.getByRole('status', { name: /notification status/i })).toHaveTextContent(
          /unsupported|not granted|granted|denied/i,
        );
        expect(screen.getByRole('button', { name: /test sound/i })).toBeInTheDocument();
      });

      it('adds a task from the timer and selects it for the next focus session', async () => {
        const user = userEvent.setup();
        render(<App />);
        await h1(/^today$/i);
        await user.click(
          within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
            name: 'Study',
          }),
        );
        await h1(/^focus timer$/i);

        await user.click(screen.getByRole('button', { name: /^add task$/i }));
        const dialog = screen.getByRole('dialog', { name: 'Add task for focus' });
        await user.type(
          within(dialog).getByRole('textbox', { name: /^task/i }),
          'Review chapter 4',
        );
        await user.click(within(dialog).getByRole('button', { name: /^add task$/i }));

        expect(screen.getByLabelText(/attribute this focus session/i)).not.toHaveValue('');
        expect(
          (screen.getByRole('option', { name: 'Review chapter 4' }) as HTMLOptionElement).selected,
        ).toBe(true);
      });
    });
  });

  it('retains focus while typing in text and time fields', async () => {
    const user = userEvent.setup();
    render(<App />);
    await h1(/^today$/i);

    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
        name: /^timetable/i,
      }),
    );
    await screen.findByRole('heading', { level: 1, name: /^timetable$/i });
    await user.click(screen.getByRole('button', { name: /add class/i }));

    const subject = screen.getByRole('textbox', { name: /Subject/ });
    await user.type(subject, 'Math');
    expect(subject).toHaveValue('Math');
    expect(subject).toHaveFocus();

    const starts = screen.getByLabelText(/Starts/);
    await user.clear(starts);
    await user.type(starts, '10:30');
    expect(starts).toHaveValue('10:30');
    expect(starts).toHaveFocus();
  });
});

describe('calendar rendering', () => {
  it('keeps date numbers visible for hover, focus, selected, today, and adjacent dates', async () => {
    const user = userEvent.setup();
    render(<App />);
    await h1(/^today$/i);

    await user.click(
      within(screen.getByRole('navigation', { name: 'Main' })).getByRole('link', {
        name: /^plan/i,
      }),
    );
    await h1(/^calendar$/i);
    const grid = await screen.findByRole('grid', { name: /\d{4}/ });
    const days = screen.getAllByRole('gridcell');

    expect(days.length).toBeGreaterThanOrEqual(28);
    for (const day of days) {
      expect(day.querySelector('.calendar-day__number')).toBeVisible();
      expect(getComputedStyle(day).opacity).not.toBe('0.42');
    }

    const adjacent = days.find((day) => day.classList.contains('calendar-day--out'));
    expect(adjacent).toBeDefined();
    expect(adjacent?.querySelector('.calendar-day__number')).toHaveTextContent(/\d+/);

    const today = days.find((day) => day.getAttribute('aria-current') === 'date');
    expect(today).toBeDefined();
    if (!today) throw new Error('Expected the calendar to contain today');
    await user.hover(today);
    today.focus();
    expect(today).toHaveFocus();
    expect(today).toHaveAttribute('aria-current', 'date');

    await user.click(today!);
    expect(today).toHaveClass('calendar-day--selected');
    expect(today.querySelector('.calendar-day__number')).toBeVisible();
    document.documentElement.dataset.theme = 'light';
    expect(getComputedStyle(today).color).not.toBe('transparent');
    document.documentElement.dataset.theme = 'dark';
    expect(getComputedStyle(today).color).not.toBe('transparent');
    expect(grid).toBeInTheDocument();
  });
});

describe('theme cycling', () => {
  it('never offers a preference that resolves to the current appearance', async () => {
    const { nextThemePreference } = await import('../src/hooks/useTheme');
    // With no OS light preference, matchMedia().matches is false -> system resolves dark.
    // So cycling from 'system' must skip 'dark' (same appearance) and land on 'light'.
    expect(nextThemePreference('system')).toBe('light');
    expect(nextThemePreference('dark')).toBe('light');
    expect(nextThemePreference('light')).toBe('dark');
  });

  it('changes the applied theme on every click', async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByRole('heading', { level: 1, name: /^today$/i });

    const toggle = () =>
      screen.getAllByRole('button').find((b) => /theme/i.test(b.getAttribute('aria-label') ?? ''));
    const seen: string[] = [document.documentElement.dataset.theme ?? ''];
    for (let i = 0; i < 4; i++) {
      await user.click(toggle()!);
      seen.push(document.documentElement.dataset.theme ?? '');
    }
    // Every consecutive pair must differ — no dead clicks.
    for (let i = 1; i < seen.length; i++) {
      expect(seen[i], `click ${i} produced no visible change: ${seen.join(' -> ')}`).not.toBe(
        seen[i - 1],
      );
    }
  });
});
