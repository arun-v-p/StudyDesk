import { format, addDays } from 'date-fns';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { AppStoreProvider, KEYS } from '../src/store/AppStore';
import { SCHEMA_VERSION } from '../src/store/usePersistentState';
import { DeadlinesPage } from '../src/pages/DeadlinesPage';

function deadline(id: string, title: string) {
  return {
    id,
    title,
    subject: 'Mathematics',
    description: '',
    dueDate: format(addDays(new Date(), 2), 'yyyy-MM-dd'),
    dueTime: '18:00',
    priority: 'high',
    completed: false,
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

function renderPage() {
  return render(
    <AppStoreProvider>
      <DeadlinesPage />
    </AppStoreProvider>,
  );
}

describe('deadline editor selection', () => {
  it('saves the displayed deadline without reporting that none is selected', async () => {
    localStorage.setItem(
      KEYS.deadlines,
      JSON.stringify({
        v: SCHEMA_VERSION,
        data: [deadline('d1', 'Graph theory'), deadline('d2', 'Set theory')],
      }),
    );
    const user = userEvent.setup();
    renderPage();

    const title = await screen.findByLabelText('Title');
    expect(title).toHaveValue('Graph theory');

    await user.clear(title);
    await user.type(title, 'Graph theory revised');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.queryByText('Select a deadline to edit.')).not.toBeInTheDocument();
    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(KEYS.deadlines) ?? '{}');
      expect(saved.data.find((item: { id: string }) => item.id === 'd1').title).toBe(
        'Graph theory revised',
      );
    });
  });

  it('moves the selection when another row is activated', async () => {
    localStorage.setItem(
      KEYS.deadlines,
      JSON.stringify({
        v: SCHEMA_VERSION,
        data: [deadline('d1', 'Graph theory'), deadline('d2', 'Set theory')],
      }),
    );
    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole('button', { name: 'Edit Set theory' }));
    expect(screen.getByLabelText('Title')).toHaveValue('Set theory');
    expect(screen.queryByText('Select a deadline to edit.')).not.toBeInTheDocument();
  });
});
