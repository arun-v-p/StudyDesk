import { useMemo, useState, type CSSProperties } from 'react';
import { format } from 'date-fns';
import { useStore } from '../store/AppStore';
import { useNow } from '../hooks/useNow';
import { dayKey } from '../lib/dates';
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
  type Tone,
} from '../reference/Reference';
import type { ResolvedTheme } from '../hooks/useTheme';

type ScheduleItem = {
  left: string;
  top: string;
  title: string;
  chip: string;
  tone: Tone;
  icon: 'book' | 'file' | 'clock';
};

const SAMPLE_SCHEDULE: ScheduleItem[] = [
  { left: '8.333%', top: '0px', title: 'Data Structures', chip: 'Class', tone: 'lo', icon: 'book' },
  { left: '25%', top: '52px', title: 'Computer Networks', chip: 'Class', tone: 'lo', icon: 'book' },
  {
    left: '41.666%',
    top: '104px',
    title: 'Submit OS assignment',
    chip: 'High priority',
    tone: 'hp',
    icon: 'file',
  },
  { left: '50%', top: '0px', title: 'DBMS Lab', chip: 'Class', tone: 'lo', icon: 'book' },
  {
    left: '75%',
    top: '52px',
    title: 'Revision · OS scheduling',
    chip: 'Important',
    tone: 'im',
    icon: 'clock',
  },
];

const SAMPLE_TASKS = [
  {
    title: 'Python lab record',
    sub: 'Python · carried over from Saturday',
    tone: 'hp' as Tone,
    chip: 'High priority',
  },
  { title: 'OS assignment 3', sub: 'Operating Systems', tone: 'hp' as Tone, chip: 'High priority' },
  { title: 'DBMS record writing', sub: 'DBMS', tone: 'im' as Tone, chip: 'Important' },
  {
    title: 'Read CN chapter 4',
    sub: 'Computer Networks',
    tone: 'lo' as Tone,
    chip: 'Low Priority',
    done: true,
  },
];

const SAMPLE_DEADLINES = [
  { title: 'CN lab report', sub: 'Computer Networks', tone: 'hp' as Tone, chip: 'Tomorrow' },
  { title: 'DS mini project', sub: 'Data Structures', tone: 'am' as Tone, chip: 'In 4 days' },
  { title: 'DBMS record', sub: 'DBMS', tone: 'lo' as Tone, chip: 'In 10 days' },
];

export function TodayPage({ theme: _theme }: { theme: ResolvedTheme }) {
  const now = useNow(60_000);
  const { tasks, deadlines, timetable, newTask, toast } = useStore();
  const [dayOffset, setDayOffset] = useState(0);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const [sampleChecked, setSampleChecked] = useState<Record<number, boolean>>({ 3: true });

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
            <b>Keep it going!</b>
            <span>You’ve done all previous tasks!</span>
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
          meta={`| ${classes.length || SAMPLE_SCHEDULE.length} items`}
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
        <div className="lane" style={{ '--h': '156px' } as CSSProperties}>
          {classes.length > 0
            ? classes.map((entry, index) => {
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
              })
            : SAMPLE_SCHEDULE.map((item) => (
                <div className="tk" key={item.title} style={{ left: item.left, top: item.top }}>
                  <Icon name={item.icon} />
                  {item.title}
                  <Chip tone={item.tone}>{item.chip}</Chip>
                </div>
              ))}
        </div>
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
            {classes[0]?.subject ?? 'Computer Networks'}
          </div>
          <div className="eb" style={{ marginTop: 4 }}>
            {classes[0]
              ? `${classes[0].startTime}${classes[0].room ? ` · ${classes[0].room}` : ''}`
              : '11:00 · Room B110 · Lecture'}
          </div>
          <div className="val" style={{ fontSize: 30 }}>
            {classes[0] ? 'Up next' : 'in 1h 20m'}
          </div>
        </section>
      </div>

      <div className="cols a11">
        <Panel>
          <h3>Priority tasks</h3>
          {openTasks.length > 0
            ? openTasks.slice(0, 4).map((task) => (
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
                  <Chip tone="hp">High priority</Chip>
                </label>
              ))
            : SAMPLE_TASKS.map((task, index) => (
                <label className="rw" key={task.title}>
                  <input
                    type="checkbox"
                    checked={sampleChecked[index] ?? false}
                    onChange={() =>
                      setSampleChecked((checked) => ({ ...checked, [index]: !checked[index] }))
                    }
                  />
                  <span className="g1">
                    {task.title}
                    <small>{task.sub}</small>
                  </span>
                  <Chip tone={task.tone}>{task.chip}</Chip>
                </label>
              ))}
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
          {activeDeadlines.length > 0
            ? activeDeadlines.map((deadline) => (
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
            : SAMPLE_DEADLINES.map((deadline) => (
                <div className="rw" key={deadline.title}>
                  <Icon name="file" />
                  <span className="g1">
                    {deadline.title}
                    <small>{deadline.sub}</small>
                  </span>
                  <Chip tone={deadline.tone}>{deadline.chip}</Chip>
                </div>
              ))}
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
