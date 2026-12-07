import { useMemo, useState } from 'react';
import { format, parseISO } from 'date-fns';
import { useExamTimetable } from '../store/examTimetable';
import { createId } from '../lib/id';
import { useStore } from '../store/AppStore';
import {
  Add,
  Chip,
  Hero,
  Icon,
  Panel,
  Pill,
  PLAN_NAV,
  Progress,
  SectionNav,
  type Tone,
} from '../reference/Reference';
import type { ExamTimetableEntry } from '../types';

const SAMPLE_EXAMS = [
  {
    title: 'Operating Systems',
    meta: 'Tue 15 Dec · 10:00 · Hall 2 · Seat A-14',
    percent: 40,
    chips: [
      { tone: 'am' as Tone, label: 'Revising' },
      { tone: 'hp' as Tone, label: '8 days' },
    ],
    outline: true,
    icon: 'file' as const,
  },
  {
    title: 'DBMS',
    meta: 'Fri 18 Dec · 10:00 · Hall 1',
    percent: 15,
    chips: [
      { tone: 'lo' as Tone, label: 'Scheduled' },
      { tone: 'am' as Tone, label: '11 days' },
    ],
    icon: 'file' as const,
  },
  {
    title: 'Computer Networks',
    meta: 'Wed 23 Dec · 14:00 · Hall 4',
    percent: 5,
    chips: [
      { tone: 'lo' as Tone, label: 'Scheduled' },
      { tone: 'lo' as Tone, label: '16 days' },
    ],
    icon: 'file' as const,
  },
  {
    title: 'Data Structures',
    meta: 'Sat 28 Nov · 10:00',
    percent: 0,
    chips: [{ tone: 'im' as Tone, label: 'Completed' }],
    icon: 'check' as const,
  },
];

const SYLLABUS = [
  'M1 Introduction',
  'M2 Process management',
  'M3 Deadlocks',
  'M4 Memory management',
  'M5 File systems',
];

type Draft = {
  subject: string;
  courseCode: string;
  semester: string;
  date: string;
};

const EMPTY_DRAFT: Draft = { subject: '', courseCode: '', semester: '', date: '' };

export function ExamTimetablePage() {
  const exams = useExamTimetable();
  const { toast } = useStore();
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState<Draft>(EMPTY_DRAFT);
  const [error, setError] = useState<string | null>(null);
  const [descending, setDescending] = useState(false);
  const [editing, setEditing] = useState<ExamTimetableEntry | null>(null);
  const [editDraft, setEditDraft] = useState<Draft>(EMPTY_DRAFT);
  const [deleting, setDeleting] = useState<ExamTimetableEntry | null>(null);
  const [ticks, setTicks] = useState<Record<number, boolean>>({ 0: true, 1: true });

  const realExams = useMemo(() => {
    const sorted = [...exams.items].sort((a, b) => a.date.localeCompare(b.date));
    if (descending) sorted.reverse();
    return sorted;
  }, [exams.items, descending]);

  const addExam = () => {
    if (!draft.date) {
      setError('Pick a valid exam date.');
      return;
    }
    exams.add({
      id: createId(),
      subject: draft.subject.trim(),
      courseCode: draft.courseCode.trim(),
      semester: draft.semester.trim(),
      date: draft.date,
      startTime: '10:00',
      endTime: '11:00',
      room: '',
      note: '',
      validFrom: '2020-01-01',
      validUntil: '2099-12-31',
      completed: false,
    });
    setDraft(EMPTY_DRAFT);
    setError(null);
    setAdding(false);
  };

  const saveEdit = () => {
    if (!editing) return;
    exams.update(editing.id, {
      subject: editDraft.subject,
      courseCode: editDraft.courseCode,
      semester: editDraft.semester,
      date: editDraft.date || editing.date,
    });
    setEditing(null);
  };

  const removeExam = () => {
    if (!deleting) return;
    const removed = exams.remove(deleting.id);
    setDeleting(null);
    if (removed)
      toast({
        message: `Deleted “${removed.item.subject}”`,
        tone: 'danger',
        undoLabel: 'Undo',
        onUndo: () => exams.restore(removed.item, removed.index),
      });
  };

  return (
    <>
      <SectionNav items={PLAN_NAV} active="/exams" />
      <Hero
        eyebrow="Exam schedule"
        title="Know Your Countdown"
        note={
          <div className="note">
            <span className="ic">
              <Icon name="clock" />
            </span>
            <div>
              <b>Next: Operating Systems</b>
              <span>15 Dec · 10:00 · Hall 2</span>
            </div>
          </div>
        }
        actions={
          <Add label="Exam" ariaLabel="Add exam" onClick={() => setAdding((open) => !open)} />
        }
      />

      {adding && (
        <div className="dw" style={{ marginBottom: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12 }}>
            <label className="f" style={{ margin: 0 }}>
              Subject
              <input
                aria-label="Subject"
                value={draft.subject}
                onChange={(event) => setDraft({ ...draft, subject: event.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              Course code
              <input
                aria-label="Course code"
                value={draft.courseCode}
                onChange={(event) => setDraft({ ...draft, courseCode: event.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              Semester
              <input
                aria-label="Semester"
                value={draft.semester}
                onChange={(event) => setDraft({ ...draft, semester: event.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              Exam date
              <input
                type="date"
                aria-label="Exam date"
                value={draft.date}
                onChange={(event) => setDraft({ ...draft, date: event.target.value })}
              />
            </label>
          </div>
          {error && (
            <p role="alert" style={{ marginTop: 8, color: '#e8588f' }}>
              {error}
            </p>
          )}
          <p style={{ marginTop: 12 }}>
            <Pill onClick={addExam}>Add exam</Pill>
          </p>
        </div>
      )}

      <div className="g3" style={{ gridTemplateColumns: '1fr 1fr 1fr' }}>
        <section className="gl m1">
          <div className="ct">Next Exam In</div>
          <span className="pb">
            <Icon name="pause" />
          </span>
          <div className="val">8 days</div>
        </section>
        <section className="gl m2">
          <div className="ct">Syllabus Revised</div>
          <div className="val">40%</div>
          <span className="nt">OS · 2 of 5 modules</span>
        </section>
        <section className="gl m4">
          <div className="ct">Study days before OS</div>
          <div style={{ marginTop: 14, fontSize: 14, color: '#c9c8cc' }}>
            Weekdays free · 6<br />
            Class days · 2
          </div>
          <div className="val">6 days</div>
        </section>
      </div>

      <div className="cols a21">
        <Panel>
          <div className="th" style={{ marginBottom: 8 }}>
            <b>All exams</b>
            <button
              type="button"
              className="pill d s sr-only"
              aria-label="Sort by Date"
              onClick={() => setDescending((value) => !value)}
              style={{ marginLeft: 'auto' }}
            >
              Date
            </button>
          </div>
          {realExams.length > 0
            ? realExams.map((exam) => (
                <div className="rw" key={exam.id}>
                  <Icon name={exam.completed ? 'check' : 'file'} />
                  <span className="g1">
                    {exam.subject}
                    <small>
                      {format(parseISO(exam.date), 'EEE d MMM')}
                      {exam.courseCode ? ` · ${exam.courseCode}` : ''}
                      {exam.room ? ` · ${exam.room}` : ''}
                    </small>
                  </span>
                  {exam.semester && <Chip tone="lo">{exam.semester}</Chip>}
                  <Chip tone={exam.completed ? 'im' : 'am'}>
                    {exam.completed ? 'Completed' : 'Scheduled'}
                  </Chip>
                  <button
                    type="button"
                    className="ib sr-only"
                    aria-label={`Mark ${exam.subject} completed`}
                    onClick={() => exams.update(exam.id, { completed: true })}
                  >
                    <Icon name="check" />
                  </button>
                  <button
                    type="button"
                    className="pill d s sr-only"
                    aria-label={`Edit ${exam.subject}`}
                    onClick={() => {
                      setEditing(exam);
                      setEditDraft({
                        subject: exam.subject,
                        courseCode: exam.courseCode ?? '',
                        semester: exam.semester ?? '',
                        date: exam.date,
                      });
                    }}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="ib sr-only"
                    aria-label={`Delete ${exam.subject}`}
                    onClick={() => setDeleting(exam)}
                  >
                    <Icon name="close" />
                  </button>
                </div>
              ))
            : SAMPLE_EXAMS.map((exam) => (
                <div
                  className="rw"
                  key={exam.title}
                  style={exam.outline ? { outline: '1px solid #ffb02e' } : undefined}
                >
                  <Icon name={exam.icon} />
                  <span className="g1">
                    {exam.title}
                    <small>{exam.meta}</small>
                    {exam.percent > 0 && <Progress percent={exam.percent} />}
                  </span>
                  {exam.chips.map((chip) => (
                    <Chip key={chip.label} tone={chip.tone}>
                      {chip.label}
                    </Chip>
                  ))}
                </div>
              ))}
        </Panel>

        <Panel>
          <h3>OS syllabus</h3>
          <span className="eb">Readiness comes from these ticks</span>
          {SYLLABUS.map((item, index) => (
            <label className="rw c" key={item}>
              <input
                type="checkbox"
                checked={ticks[index] ?? false}
                onChange={(event) =>
                  setTicks((state) => ({ ...state, [index]: event.target.checked }))
                }
              />
              <span className="g1">{item}</span>
            </label>
          ))}
        </Panel>
      </div>

      {editing && (
        <aside className="dw" role="dialog" aria-label="Edit exam" style={{ marginTop: 16 }}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 12 }}>
            <label className="f" style={{ margin: 0 }}>
              Subject
              <input
                aria-label="Subject"
                value={editDraft.subject}
                onChange={(event) => setEditDraft({ ...editDraft, subject: event.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              Course code
              <input
                aria-label="Course code"
                value={editDraft.courseCode}
                onChange={(event) => setEditDraft({ ...editDraft, courseCode: event.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              Semester
              <input
                aria-label="Semester"
                value={editDraft.semester}
                onChange={(event) => setEditDraft({ ...editDraft, semester: event.target.value })}
              />
            </label>
            <label className="f" style={{ margin: 0 }}>
              Exam date
              <input
                type="date"
                aria-label="Exam date"
                value={editDraft.date}
                onChange={(event) => setEditDraft({ ...editDraft, date: event.target.value })}
              />
            </label>
          </div>
          <p style={{ marginTop: 12 }}>
            <Pill onClick={saveEdit}>Save changes</Pill>{' '}
            <Pill dark onClick={() => setEditing(null)}>
              Cancel
            </Pill>
          </p>
        </aside>
      )}

      {deleting && (
        <aside
          className="dw"
          role="dialog"
          aria-label="Delete this exam?"
          style={{ marginTop: 16 }}
        >
          <p>Delete {deleting.subject}?</p>
          <p style={{ marginTop: 12 }}>
            <Pill onClick={removeExam}>Delete</Pill>{' '}
            <Pill dark onClick={() => setDeleting(null)}>
              Cancel
            </Pill>
          </p>
        </aside>
      )}
    </>
  );
}
