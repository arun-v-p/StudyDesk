import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { CalendarPage } from '../src/pages/CalendarPage';
import { AppStoreProvider, KEYS } from '../src/store/AppStore';
import { SCHEMA_VERSION } from '../src/store/usePersistentState';

function renderPage() {
  return render(
    <AppStoreProvider>
      <CalendarPage />
    </AppStoreProvider>,
  );
}

function cell(name: string) {
  return screen.getByRole('gridcell', { name });
}

function advance(months: number) {
  for (let index = 0; index < months; index += 1)
    fireEvent.click(screen.getByRole('button', { name: 'Next month' }));
}

describe('calendar date synchronization', () => {
  it('keeps the selected day in sync when navigating between months', async () => {
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByText('Tue, 15 December')).toBeInTheDocument();
    expect(cell('15 December 2026')).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('Fri, 15 January')).toBeInTheDocument();
    expect(cell('15 January 2027')).toHaveAttribute('aria-selected', 'true');
    expect(screen.queryByText('Tue, 15 December')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    expect(screen.getByText('Tue, 15 December')).toBeInTheDocument();
    expect(cell('15 December 2026')).toHaveAttribute('aria-selected', 'true');
  });

  it('clamps a day that does not exist in the destination month', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    fireEvent.click(cell('31 January 2027'));
    expect(screen.getByText('Sun, 31 January')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Next month' }));
    expect(screen.getByText('Sun, 28 February')).toBeInTheDocument();
    expect(cell('28 February 2027')).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: 'Previous month' }));
    // The clamp rule keeps the same (valid) day number across navigation.
    expect(screen.getByText('Thu, 28 January')).toBeInTheDocument();
    expect(cell('28 January 2027')).toHaveAttribute('aria-selected', 'true');
  });

  it('renders February lengths including leap years', () => {
    renderPage();

    advance(14); // December 2026 -> February 2028
    expect(screen.getByText('Tue, 15 February')).toBeInTheDocument();
    expect(
      screen
        .getAllByRole('gridcell')
        .some((day) => day.getAttribute('aria-label') === '29 February 2028'),
    ).toBe(true);

    advance(24); // February 2030
    expect(
      screen
        .getAllByRole('gridcell')
        .some((day) => day.getAttribute('aria-label') === '29 February 2030'),
    ).toBe(false);
    expect(
      screen
        .getAllByRole('gridcell')
        .some((day) => day.getAttribute('aria-label') === '28 February 2030'),
    ).toBe(true);
  });

  it('shows only events belonging to the selected date', () => {
    localStorage.setItem(
      KEYS.calendarEvents,
      JSON.stringify({
        v: SCHEMA_VERSION,
        data: [
          {
            id: 'e1',
            title: 'Orientation',
            description: '',
            location: '',
            startDate: '2026-12-10',
            endDate: '2026-12-10',
            allDay: true,
            createdAt: '2026-01-01T00:00:00.000Z',
            updatedAt: '2026-01-01T00:00:00.000Z',
          },
        ],
      }),
    );
    renderPage();

    fireEvent.click(cell('10 December 2026, 1 item'));
    expect(
      within(screen.getByRole('region', { name: 'Events' })).getByText('Orientation'),
    ).toBeInTheDocument();

    fireEvent.click(cell('11 December 2026'));
    expect(screen.queryByRole('region', { name: 'Events' })).not.toBeInTheDocument();
  });
});
