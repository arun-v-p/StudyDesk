import { useState, type CSSProperties } from 'react';
import { useStore } from '../store/AppStore';
import type { TimetableEntry } from '../types';
import {
  Add,
  Chip,
  Panel,
  Pill,
  PLAN_NAV,
  Progress,
  SectionHead,
  SectionNav,
  Segmented,
} from '../reference/Reference';

function Cl({
  subject,
  room,
  color,
  today,
  ariaLabel,
}: {
  subject: string;
  room: string;
  color: string;
  today?: boolean;
  ariaLabel?: string;
}) {
  return (
    <div
      className={`cl${today ? 'm' : ''}`}
      style={{ '--c': color } as CSSProperties}
      aria-label={ariaLabel}
    >
      <b>{subject}</b>
      <small>{room}</small>
    </div>
  );
}

/** Grid built from stored classes when the user has real timetable data. */
function StoredTimetable({ entries }: { entries: TimetableEntry[] }) {
  const hours = [9, 10, 11, 12, 13, 14, 15];
  const todayIndex = new Date().getDay();
  return (
    <div className="tg" aria-label="Weekly class timetable">
      <div className="h" />
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map((day, index) => (
        <div className={index + 1 === todayIndex ? 'h n' : 'h'} key={day}>
          {index + 1 === todayIndex ? `${day} · today` : day}
        </div>
      ))}
      <ul className="sr-only" aria-label="All stored classes">
        {entries.map((entry) => (
          <li
            key={entry.id}
            aria-label={`${entry.subject}${entry.room ? ` · ${entry.room}` : ''} · ${entry.startTime} to ${entry.endTime}`}
          >
            {entry.subject}
          </li>
        ))}
      </ul>
      {hours.map((hour, period) => (
        <div key={hour} style={{ display: 'contents' }}>
          <div className="pt">
            P{period + 1}
            <small>{String(hour).padStart(2, '0')}:00</small>
          </div>
          {hour === 12 ? (
            <div className="lunch">Lunch break</div>
          ) : (
            [1, 2, 3, 4, 5].map((day) => {
              const entry = entries.find((item) => {
                const [sh] = item.startTime.split(':').map(Number);
                return item.day === day && sh === hour;
              });
              if (!entry) return <div className="e0" key={day} />;
              return (
                <Cl
                  key={entry.id}
                  subject={entry.subject}
                  room={entry.room || entry.note}
                  color={AMBER}
                  today={day === todayIndex}
                  ariaLabel={`${entry.subject}${entry.room ? ` · ${entry.room}` : ''} · ${entry.startTime} to ${entry.endTime}`}
                />
              );
            })
          )}
        </div>
      ))}
    </div>
  );
}

const AMBER = '#ffb02e';
const BLUE = '#4f9dff';
const GREEN = '#3fd68c';
const PINK = '#e8588f';
const PURPLE = '#b794ff';
const GREY = '#6b6a70';

const ATTENDANCE = [
  {
    subject: 'Data Structures',
    detail: '38/42 · 90%',
    percent: 90,
    chip: 'Can miss 8',
    tone: 'im' as const,
  },
  { subject: 'DBMS', detail: '33/38 · 87%', percent: 87, chip: 'Can miss 6', tone: 'im' as const },
  {
    subject: 'Compiler Design',
    detail: '24/30 · 80%',
    percent: 80,
    chip: 'Can miss 2',
    tone: 'am' as const,
  },
  {
    subject: 'Operating Systems',
    detail: '31/40 · 78%',
    percent: 78,
    chip: 'Can miss 1',
    tone: 'am' as const,
  },
  {
    subject: 'Networks',
    detail: '26/36 · 72%',
    percent: 72,
    chip: 'Attend next 4',
    tone: 'hp' as const,
  },
];

export function TimetablePage({ theme: _theme }: { theme: 'dark' | 'light' }) {
  const { newTimetableEntry, timetable, toast } = useStore();
  const [view, setView] = useState<'Grid' | 'Timeline'>('Grid');
  const [subject, setSubject] = useState('');
  const [adding, setAdding] = useState(false);

  const addClass = () => {
    const title = subject.trim();
    if (!title) return;
    timetable.add(
      newTimetableEntry({
        day: 1,
        startTime: '09:00',
        endTime: '10:00',
        subject: title,
        room: '',
        note: '',
      }),
    );
    setSubject('');
    setAdding(false);
    toast({ message: 'Class added to Monday, 09:00', tone: 'success' });
  };

  return (
    <>
      <SectionNav items={PLAN_NAV} active="/timetable" />
      <div className="wh">
        <div>
          <div className="eb">Semester 5 · 7 – 11 December</div>
          <h2 className="t">Timetable</h2>
        </div>
        <span className="sp" />
        <Segmented
          options={['Grid', 'Timeline'] as const}
          value={view}
          onChange={setView}
          label="Timetable view"
        />
        <Add label="Class" onClick={() => setAdding((open) => !open)} />
        <Pill dark>Edit</Pill>
      </div>

      {adding && (
        <div className="dr">
          <div style={{ flex: 1, maxWidth: 340 }}>
            <input
              aria-label="Subject"
              placeholder="Subject"
              value={subject}
              onChange={(event) => setSubject(event.target.value)}
              onKeyDown={(event) => event.key === 'Enter' && addClass()}
              style={{ margin: 0, borderRadius: 999 }}
            />
          </div>
          <Pill onClick={addClass}>Add class</Pill>
        </div>
      )}

      <div className="cols a21" style={{ marginTop: 0 }}>
        <Panel style={{ margin: 0 }}>
          {timetable.items.length > 0 ? (
            <StoredTimetable entries={timetable.items} />
          ) : (
            <div className="tg">
              <div className="h" />
              <div className="h n">Mon · today</div>
              <div className="h">Tue</div>
              <div className="h">Wed</div>
              <div className="h">Thu</div>
              <div className="h">Fri</div>

              <div className="pt">
                P1<small>09:00</small>
              </div>
              <Cl subject="Data Structures" room="Rm B204" color={AMBER} today />
              <Cl subject="Operating Systems" room="Rm B101" color={BLUE} />
              <Cl subject="Networks" room="Rm B110" color={GREEN} />
              <Cl subject="DBMS" room="Rm B207" color={PINK} />
              <Cl subject="Operating Systems" room="Rm B101" color={BLUE} />

              <div className="pt">
                P2<small>10:00</small>
              </div>
              <Cl subject="Data Structures" room="Rm B204" color={AMBER} today />
              <Cl subject="Compiler Design" room="Rm B105" color={PURPLE} />
              <Cl subject="Networks" room="Rm B110" color={GREEN} />
              <Cl subject="Operating Systems" room="Rm B101" color={BLUE} />
              <Cl subject="Data Structures" room="Rm B204" color={AMBER} />

              <div className="pt">
                P3<small>11:00</small>
              </div>
              <Cl subject="Networks" room="Rm B110" color={GREEN} today />
              <Cl subject="Compiler Design" room="Rm B105" color={PURPLE} />
              <Cl subject="Data Structures" room="Rm B204" color={AMBER} />
              <Cl subject="Compiler Design" room="Rm B105" color={PURPLE} />
              <Cl subject="DBMS" room="Rm B207" color={PINK} />

              <div className="pt">
                P4<small>12:00</small>
              </div>
              <div className="lunch">Lunch break</div>

              <div className="pt">
                P5<small>13:00</small>
              </div>
              <Cl subject="DBMS Lab" room="Lab 3 · Batch B1" color={PINK} today />
              <Cl subject="DBMS Lab" room="Lab 3 · Batch B1" color={PINK} />
              <Cl subject="Networks Lab" room="Lab 2 · Batch B2" color={GREEN} />
              <Cl subject="Networks Lab" room="Lab 2 · Batch B2" color={GREEN} />
              <Cl subject="Library" room="Self study" color={GREY} />

              <div className="pt">
                P6<small>14:00</small>
              </div>
              <Cl subject="DBMS Lab" room="Lab 3 · Batch B1" color={PINK} today />
              <Cl subject="DBMS Lab" room="Lab 3 · Batch B1" color={PINK} />
              <Cl subject="Networks Lab" room="Lab 2 · Batch B2" color={GREEN} />
              <Cl subject="Networks Lab" room="Lab 2 · Batch B2" color={GREEN} />
              <Cl subject="Library" room="Self study" color={GREY} />

              <div className="pt">
                P7<small>15:00</small>
              </div>
              <div className="e0" />
              <Cl subject="Tutorial" room="Rm B101" color={GREY} />
              <div className="e0" />
              <Cl subject="Seminar" room="Hall 1" color={GREY} />
              <div className="e0" />
            </div>
          )}
        </Panel>

        <Panel style={{ margin: 0 }}>
          <SectionHead title="Attendance" meta="| minimum 75%" />
          {ATTENDANCE.map((row) => (
            <div className="rw c" key={row.subject}>
              <span className="g1">
                {row.subject}
                <small>{row.detail}</small>
                <Progress percent={row.percent} />
              </span>
              <Chip tone={row.tone}>{row.chip}</Chip>
            </div>
          ))}
          <p className="eb" style={{ marginTop: 16 }}>
            Mark today’s classes:
          </p>
          <p>
            <Pill
              small
              onClick={() => toast({ message: 'Attendance is not stored yet.', tone: 'info' })}
            >
              Present
            </Pill>{' '}
            <Pill
              dark
              small
              onClick={() => toast({ message: 'Attendance is not stored yet.', tone: 'info' })}
            >
              Absent
            </Pill>
          </p>
        </Panel>
      </div>
    </>
  );
}
