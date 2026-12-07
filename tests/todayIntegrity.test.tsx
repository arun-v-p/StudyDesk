import { format } from 'date-fns';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TodayPage } from '../src/pages/TodayPage';
import { AppStoreProvider, KEYS } from '../src/store/AppStore';
import { SCHEMA_VERSION } from '../src/store/usePersistentState';

function renderPage() {
  return render(
    <AppStoreProvider>
      <TodayPage theme="dark" />
    </AppStoreProvider>,
  );
}

function save(key: string, data: unknown[]) {
  localStorage.setItem(key, JSON.stringify({ v: SCHEMA_VERSION, data }));
}

const FABRICATED = [
  'Data Structures',
  'Computer Networks',
  'Python lab record',
  'OS assignment 3',
  'CN lab report',
  'Dbms Lab',
  'DBMS record',
  'Room B110',
  '11:00',
  'in 1h 20m',
  'Keep it going!',
];

describe('Today page data integrity', () => {
  it('shows honest empty states with no sample records', () => {
    localStorage.clear();
    renderPage();

    for (const text of FABRICATED) expect(screen.queryByText(text)).not.toBeInTheDocument();

    expect(screen.getByText(/No classes scheduled for/i)).toBeInTheDocument();
    expect(screen.getByText('Nothing scheduled')).toBeInTheDocument();
    expect(screen.getByText('No open tasks.')).toBeInTheDocument();
    expect(screen.getByText('Nothing due yet.')).toBeInTheDocument();
    expect(screen.getByText('Add a task to start your day.')).toBeInTheDocument();
  });

  it('renders only records from the store when data exists', () => {
    localStorage.clear();
    const now = new Date();
    save(KEYS.tasks, [
      {
        id: 't1',
        title: 'Write report',
        completed: false,
        createdAt: now.toISOString(),
        estimatedMinutes: 30,
        subtasks: [],
      },
    ]);
    save(KEYS.deadlines, [
      {
        id: 'd1',
        title: 'Project submission',
        subject: 'Physics',
        description: '',
        dueDate: format(
          new Date(now.getFullYear(), now.getMonth(), now.getDate() + 2),
          'yyyy-MM-dd',
        ),
        dueTime: '18:00',
        priority: 'high',
        completed: false,
        createdAt: now.toISOString(),
      },
    ]);
    save(KEYS.timetable, [
      {
        id: 'c1',
        day: now.getDay(),
        startTime: '09:00',
        endTime: '10:00',
        subject: 'Applied Maths',
        room: 'Room 1',
        note: '',
      },
    ]);

    renderPage();

    expect(screen.getByText('Write report')).toBeInTheDocument();
    expect(screen.getByText('Project submission')).toBeInTheDocument();
    expect(screen.getAllByText('Applied Maths').length).toBeGreaterThan(0);
    for (const text of FABRICATED) expect(screen.queryByText(text)).not.toBeInTheDocument();
  });
});
