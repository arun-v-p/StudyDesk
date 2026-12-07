import { addDays, format } from 'date-fns';
import { render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AppStoreProvider } from '../src/store/AppStore';
import { usePomodoro, TIMER_STORAGE_KEY } from '../src/features/timer/usePomodoro';
import { TimerPage } from '../src/pages/TimerPage';

function persist(day: Date, completed: number, focusSeconds: number) {
  localStorage.setItem(
    TIMER_STORAGE_KEY,
    JSON.stringify({ day: format(day, 'yyyy-MM-dd'), completed, focusSeconds }),
  );
}

describe('timer metric consistency', () => {
  it('ignores focus seconds recorded on a previous local day', () => {
    persist(addDays(new Date(), -1), 4, 6000);
    const { result } = renderHook(() => usePomodoro());
    expect(result.current.focusSecondsToday).toBe(0);
    expect(result.current.sessionsToday).toBe(0);
  });

  it('derives the daily goal from the same persisted focus seconds', () => {
    persist(new Date(), 2, 5400);
    render(
      <AppStoreProvider>
        <TimerPage />
      </AppStoreProvider>,
    );

    expect(screen.getByText('1h 30m of 3h')).toBeInTheDocument();
    const goal = screen.getByText('Daily goal').closest('.pn')?.querySelector('.pg i');
    expect(goal).toHaveStyle({ width: '50%' });
  });
});
