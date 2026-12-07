import { useMemo, useState } from 'react';
import { useStore } from '../store/AppStore';
import { Add, Chip, LIBRARY_NAV, Panel, Pill, SectionNav, Segmented } from '../reference/Reference';
import type { Note } from '../types';

const SAMPLE_RECENT = [
  { title: 'Deadlock conditions', meta: 'OS · 2h ago' },
  { title: 'Normal forms', meta: 'DBMS · yesterday' },
  { title: 'TCP handshake', meta: 'CN · 3 days ago' },
  { title: 'Binary trees', meta: 'DS · last week' },
];

const CHECKLIST = ['Mutual exclusion', 'Hold and wait', 'No preemption', 'Circular wait'];

export function NotesPage() {
  const { notes, newNote, toast } = useStore();
  const [search, setSearch] = useState('');
  const [subject, setSubject] = useState<'All' | 'OS' | 'DBMS' | 'CN'>('All');
  const [capture, setCapture] = useState('');
  const [selected, setSelected] = useState<Note | null>(null);
  const [newNoteOpen, setNewNoteOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('Deadlock conditions');
  const [editContent, setEditContent] = useState('');
  const [ticks, setTicks] = useState<Record<string, boolean>>({
    'Mutual exclusion': true,
    'Hold and wait': true,
  });

  const recent = useMemo(() => {
    const filtered = notes.items
      .filter((note) => note.title.toLowerCase().includes(search.toLowerCase()))
      .slice(0, 4)
      .map((note) => ({
        title: note.title,
        meta: `${note.tags[0] ?? 'Note'} · recently edited`,
        note,
      }));
    return filtered.length ? filtered : SAMPLE_RECENT.map((row) => ({ ...row, note: null }));
  }, [notes.items, search]);

  const quickCapture = () => {
    const title = capture.trim();
    if (!title) return;
    const note = newNote({ title, content: '' });
    notes.add(note);
    setSelected(note);
    setCapture('');
    toast({ message: 'Note added', tone: 'success' });
  };

  return (
    <>
      <SectionNav items={LIBRARY_NAV} active="/notes" />
      <div className="wh">
        <div>
          <div className="eb">24 notes · 3 pinned</div>
          <h2 className="t">Notes</h2>
        </div>
        <span className="sp" />
        <Add label="New note" onClick={() => setNewNoteOpen((open) => !open)} />
      </div>

      <div className="dr" style={{ marginTop: 0 }}>
        <div style={{ flex: 1, maxWidth: 340 }}>
          <input
            aria-label="Search notes"
            placeholder="Search notes…"
            style={{ margin: 0, borderRadius: 999 }}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <Segmented
          options={['All', 'OS', 'DBMS', 'CN'] as const}
          value={subject}
          onChange={setSubject}
          label="Subject filter"
        />
        <span className="sp" />
        <div style={{ width: 340 }}>
          <input
            aria-label="Quick capture"
            placeholder="Quick capture — Ctrl+K from anywhere"
            style={{ margin: 0, borderRadius: 999 }}
            value={capture}
            onChange={(event) => setCapture(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                quickCapture();
              }
            }}
          />
        </div>
      </div>

      {newNoteOpen && (
        <div className="dr">
          <div style={{ flex: 1, maxWidth: 340 }}>
            <input
              aria-label="New note title"
              placeholder="Note title"
              value={capture}
              onChange={(event) => setCapture(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault();
                  quickCapture();
                }
              }}
              style={{ margin: 0, borderRadius: 999 }}
            />
          </div>
          <Pill onClick={quickCapture}>Add note</Pill>
        </div>
      )}

      <div className="cols an" style={{ marginTop: 0 }}>
        <Panel style={{ margin: 0 }}>
          <h3>Recent</h3>
          {recent.map((row, index) => (
            <div
              className="rw c"
              key={row.title}
              style={index === 0 ? { outline: '1px solid #ffb02e' } : undefined}
              role="button"
              tabIndex={0}
              onClick={() => row.note && setSelected(row.note)}
              onKeyDown={(event) => {
                if (row.note && (event.key === 'Enter' || event.key === ' ')) {
                  event.preventDefault();
                  setSelected(row.note);
                }
              }}
            >
              <span className="g1">
                {row.title}
                <small>{row.meta}</small>
              </span>
            </div>
          ))}
        </Panel>

        <Panel style={{ margin: 0, minHeight: 560 }}>
          <div className="dr">
            <div className="sg" role="group" aria-label="Formatting">
              <button type="button" className="on" aria-label="Bold">
                <b>B</b>
              </button>
              <button type="button" aria-label="Heading">
                H
              </button>
              <button type="button" aria-label="List">
                • List
              </button>
              <button type="button" aria-label="Checklist">
                ☐ Checklist
              </button>
            </div>
            <span className="sp" />
            <button
              type="button"
              className="pill d s sr-only"
              aria-label="Edit note"
              onClick={() => {
                setEditTitle(selected?.title ?? 'Deadlock conditions');
                setEditContent(selected?.content ?? '');
                setEditing(true);
              }}
            >
              Edit
            </button>
            <Chip tone="im">Saved just now</Chip>
          </div>

          <h2 style={{ fontSize: 28, fontWeight: 400, margin: '6px 0 10px' }}>
            {selected?.title ?? 'Deadlock conditions'}
          </h2>
          <p>
            <Chip tone="hp">OS</Chip> <Chip tone="am">Pinned</Chip>{' '}
            <Chip tone="lo">Exam · 15 Dec</Chip> <Chip tone="lo">Topic · Deadlocks</Chip>
          </p>
          <p style={{ marginTop: 18, color: '#c9c8cc' }}>Four conditions must hold together:</p>
          {CHECKLIST.map((item) => (
            <label className="rw c" key={item}>
              <input
                type="checkbox"
                checked={ticks[item] ?? false}
                onChange={(event) =>
                  setTicks((state) => ({ ...state, [item]: event.target.checked }))
                }
              />
              <span className="g1">{item}</span>
            </label>
          ))}
          <p style={{ marginTop: 18, color: '#c9c8cc' }}>
            Break any one condition and deadlock cannot occur.
          </p>
          <p className="eb" style={{ marginTop: 24 }}>
            Linked from: Revision · Deadlocks
          </p>
        </Panel>
      </div>

      {editing && (
        <aside className="dw" role="dialog" aria-label="Edit note" style={{ marginTop: 16 }}>
          <label className="f" style={{ margin: 0 }}>
            Title
            <input
              aria-label="Note title"
              value={editTitle}
              onChange={(event) => setEditTitle(event.target.value)}
            />
          </label>
          <label className="f">
            Content
            <textarea
              aria-label="Note content"
              value={editContent}
              onChange={(event) => setEditContent(event.target.value)}
              rows={6}
            />
          </label>
          <p>
            <Pill
              onClick={() => {
                if (selected) notes.update(selected.id, { title: editTitle, content: editContent });
                setEditing(false);
              }}
            >
              Save note
            </Pill>{' '}
            <Pill dark onClick={() => setEditing(false)}>
              Cancel
            </Pill>
          </p>
        </aside>
      )}
    </>
  );
}
