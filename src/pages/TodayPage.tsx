import { useMemo, useState, type CSSProperties } from 'react';
import { format } from 'date-fns';
import { useStore } from '../store/AppStore';
import { useNow } from '../hooks/useNow';
import { dayKey, isValidDayKey } from '../lib/dates';
import { deadlineStatus, sortDeadlines } from '../lib/status';
import { selectActiveDeadlines } from '../store/selectors';
import { entriesForDay } from '../features/timetable/layout';
import { taskCompletionPatch } from '../features/tasks/workload';
import {
  Add,
  Chip,
  IB,
  Icon,
  Panel,
  Pill,
  SafeLink as Link,
  SectionHead,
} from '../reference/Reference';
import type { ResolvedTheme } from '../hooks/useTheme';

/**
 * The shell only renders this page after the account profile is ready, and
 * collections are read synchronously from validated local storage. An empty
 * array therefore means "no records", not "still loading".
 */
export function TodayPage({ theme: _theme }: { theme: ResolvedTheme }) {
  const now = useNow(60_000);
  const { tasks, deadlines, timetable, newTask, toast } = useStore();
  const [dayOffset, setDayOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');

  const today = useMemo(() => {
    const date = new Date(now);
    date.setDate(date.getDate() + dayOffset);
    return date;
  }, [now, dayOffset]);
  const todayKey = dayKey(today);

  const openTasks = useMemo(
    () =>
      tasks.items
        .filter((task) => !task.completed)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
    [tasks.items],
  );
  const completedToday = tasks.items.filter(
    (task) => task.completed && task.completedAt && dayKey(new Date(task.completedAt)) === todayKey,
  ).length;
  const total = openTasks.length + completedToday;
  const percent = total === 0 ? 0 : Math.round((completedToday / total) * 100);
  const focusMinutes = tasks.items.reduce((sum, task) => sum + (task.actualFocusMinutes ?? 0), 0);
  const focusLabel =
    focusMinutes >= 60
      ? `${Math.floor(focusMinutes / 60)}h ${focusMinutes % 60}m`
      : `${focusMinutes}m`;

  const activeDeadlines = useMemo(
    () => sortDeadlines(selectActiveDeadlines(deadlines.items)).slice(0, 5),
    [deadlines.items],
  );
  const classes = useMemo(
    () => entriesForDay(timetable.items, today.getDay()),
    [timetable.items, today],
  );

  const add = () => {
    const title = draft.trim();
    if (!title) return;
    tasks.add(newTask(title, todayKey));
    setDraft('');
    setAdding(false);
    toast({ message: 'Task added', tone: 'success' });
  };

  return (
    <>
      <div className="hero">
        <div>
          <div className="eb">Your daily plan</div>
          <h1>Stay on Track Today</h1>
        </div>
        <span className="vr" />
        <div className="note">
          <span className="ic">
            <Icon name="check" />
          </span>
          <div>
            {total > 0 && completedToday === total ? (
              <>
                <b>All done for today</b>
                <span>
                  {completedToday} task{completedToday === 1 ? '' : 's'} completed today
                </span>
              </>
            ) : (
              <>
                <b>Your Daily Goals</b>
                <span>
                  {total === 0
                    ? 'Add a task to start your day.'
                    : `${completedToday} of ${total} tasks completed`}
                </span>
              </>
            )}
          </div>
        </div>
        <span className="sp" />
        <Add label="Task" onClick={() => setAdding((open) => !open)} />
        <Add label="Note" to="/notes" />
        <Add label="Deadline" to="/deadlines" />
        <Link className="pill" to="/timer">
          Start focus
        </Link>
      </div>

      {adding && (
        <div className="dr">
          <div style={{ flex: 1, maxWidth: 520 }}>
            <input
              aria-label="New task"
              placeholder="Add a task and press Enter"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  add();
                }
              }}
            />
          </div>
          <Pill onClick={add}>Add task</Pill>
        </div>
      )}

      <div className="dr">
        <div className="dc">
          {format(today, 'd')}
          <small>{format(today, 'MMM')}</small>
        </div>
        <span className="eb">Your Daily Goals</span>
        <b style={{ fontWeight: 500 }}>
          {completedToday}/{total} completed
        </b>
        <span className="sp" />
        <IB label="Previous" onClick={() => setDayOffset((offset) => offset - 1)}>
          <Icon name="left" />
        </IB>
        <IB label="Next" onClick={() => setDayOffset((offset) => offset + 1)}>
          <Icon name="right" />
        </IB>
      </div>

      <Panel style={{ marginTop: 0 }}>
        <SectionHead
          title="Today’s Schedule"
          meta={`| ${classes.length} items`}
          action={
            <Link to="/calendar" style={{ marginLeft: 'auto', color: '#fff', fontSize: 12 }}>
              Add an Event
            </Link>
          }
        />
        <div className="ax" aria-hidden="true">
          {Array.from({ length: 13 }, (_, index) => {
            const hour = 8 + index;
            return (
              <span key={index}>
                {hour % 12 || 12} {hour < 12 ? 'AM' : 'PM'}
              </span>
            );
          })}
        </div>
        {classes.length === 0 ? (
          <p className="text-subtle py-1 text-sm">
            No classes scheduled for {format(today, 'EEEE')}.
          </p>
        ) : (
          <div className="lane" style={{ '--h': '156px' } as CSSProperties}>
            {classes.map((entry, index) => {
              const [sh, sm] = entry.startTime.split(':').map(Number);
              const start = (sh ?? 8) * 60 + (sm ?? 0);
              return (
                <div
                  key={entry.id}
                  className="tk"
                  style={{
                    left: `calc(( ${Math.max(8, Math.floor(start / 60))} - 8) * 8.333%)`,
                    top: `${index * 52}px`,
                  }}
                >
                  <Icon name="book" />
                  {entry.subject}
                  <Chip tone="lo">Class</Chip>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      <div className="g3" style={{ marginTop: 16, gridTemplateColumns: '1fr 1fr 1fr' }}>
        <section className="gl m1">
          <div className="ct">Deep Work Time</div>
          <span className="pb">
            <Icon name="pause" />
          </span>
          <div className="val">{focusLabel}</div>
        </section>
        <section className="gl m2">
          <div className="ct">Study Progress</div>
          <div className="val">{percent}%</div>
          <span className="nt">
            {completedToday} of {total} tasks
          </span>
        </section>
        <section className="gl m4">
          <div className="ct">Next up</div>
          <div style={{ fontSize: 22, marginTop: 16 }}>
            {classes[0]?.subject ?? 'Nothing scheduled'}
          </div>
          <div className="eb" style={{ marginTop: 4 }}>
            {classes[0]
              ? `${classes[0].startTime}${classes[0].room ? ` · ${classes[0].room}` : ''}`
              : 'Your next class will appear here'}
          </div>
          <div className="val" style={{ fontSize: 30 }}>
            {classes[0] ? 'Up next' : '—'}
          </div>
        </section>
      </div>

      <div className="cols a11">
        <Panel>
          <h3>Priority tasks</h3>
          {openTasks.length === 0 ? (
            <p className="text-subtle py-1 text-sm">No open tasks.</p>
          ) : (
            openTasks.slice(0, 4).map((task) => (
              <label className="rw" key={task.id}>
                <input
                  type="checkbox"
                  aria-label={`Mark “${task.title}” as done`}
                  onChange={() => {
                    tasks.update(task.id, taskCompletionPatch(task, true));
                    toast({ message: 'Task completed', tone: 'success' });
                  }}
                />
                <span className="g1">
                  {task.title}
                  <small>
                    {task.estimatedMinutes ? `${task.estimatedMinutes}m planned` : 'No estimate'}
                  </small>
                </span>
                <Chip
                  tone={
                    isValidDayKey(task.dueDate) && task.dueDate < todayKey
                      ? 'hp'
                      : task.dueDate === todayKey
                        ? 'am'
                        : 'lo'
                  }
                >
                  {isValidDayKey(task.dueDate) && task.dueDate < todayKey
                    ? 'Overdue'
                    : task.dueDate === todayKey
                      ? 'Today'
                      : 'Task'}
                </Chip>
              </label>
            ))
          )}
          {tasks.items.filter((task) => task.completed).length > 0 && (
            <details style={{ marginTop: 12 }}>
              <summary style={{ cursor: 'pointer', fontSize: 13 }}>
                Completed tasks ({tasks.items.filter((task) => task.completed).length})
              </summary>
              {tasks.items
                .filter((task) => task.completed)
                .map((task) => (
                  <label className="rw" key={task.id}>
                    <input
                      type="checkbox"
                      checked
                      aria-label={`Mark “${task.title}” as incomplete`}
                      onChange={() => tasks.update(task.id, taskCompletionPatch(task, false))}
                    />
                    <span className="g1">
                      {task.title}
                      <small>Completed</small>
                    </span>
                    <button
                      type="button"
                      className="pill d s"
                      onClick={() => tasks.update(task.id, taskCompletionPatch(task, false))}
                    >
                      Reopen
                    </button>
                  </label>
                ))}
            </details>
          )}
        </Panel>
        <Panel>
          <h3>Upcoming deadlines</h3>
          {activeDeadlines.length === 0 ? (
            <p className="text-subtle py-1 text-sm">Nothing due yet.</p>
          ) : (
            activeDeadlines.map((deadline) => (
              <div className="rw" key={deadline.id}>
                <Icon name="file" />
                <span className="g1">
                  {deadline.title}
                  <small>{deadline.subject}</small>
                </span>
                <Chip
                  tone={
                    deadlineStatus(deadline, now) === 'overdue'
                      ? 'hp'
                      : deadlineStatus(deadline, now) === 'today'
                        ? 'am'
                        : 'lo'
                  }
                >
                  {format(new Date(`${deadline.dueDate}T12:00:00`), 'd MMM')}
                </Chip>
              </div>
            ))
          )}
          <Link
            to="/deadlines"
            style={{ display: 'inline-block', marginTop: 14, color: '#fff', fontSize: 13 }}
          >
            View all deadlines
          </Link>
        </Panel>
      </div>
    </>
  );
}
