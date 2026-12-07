import { useState } from 'react';
import {
  Add,
  Chip,
  Panel,
  Pill,
  Progress,
  STUDY_NAV,
  SectionNav,
  Segmented,
  type Tone,
} from '../reference/Reference';

const DAYS: { label: string; count: number; tone: Tone }[] = [
  { label: 'Mon 3', count: 3, tone: 'hp' },
  { label: 'Tue 2', count: 2, tone: 'am' },
  { label: 'Wed 1', count: 1, tone: 'lo' },
  { label: 'Thu 0', count: 0, tone: 'lo' },
  { label: 'Fri 2', count: 2, tone: 'lo' },
  { label: 'Sat 1', count: 1, tone: 'lo' },
  { label: 'Sun 0', count: 0, tone: 'lo' },
];

const DUE = [
  { title: 'Paging', meta: 'Operating Systems · review #3 · next in 7 days', confidence: 3 },
  {
    title: 'Deadlock conditions',
    meta: 'Operating Systems · review #2 · next in 3 days',
    confidence: 4,
  },
  { title: 'Joins', meta: 'DBMS · review #1 · next in 3 days', confidence: 2 },
];

const TOPICS = [
  { title: 'Deadlocks', meta: 'OS · linked: note, exam', percent: 80 },
  { title: 'CPU scheduling', meta: 'OS · linked: exam', percent: 55 },
  { title: 'Normalisation', meta: 'DBMS · linked: note', percent: 30 },
];

export function RevisionPage() {
  const [view, setView] = useState<'Today' | 'Week' | 'All'>('Today');
  const [reviewed, setReviewed] = useState<Record<string, boolean>>({});

  return (
    <>
      <SectionNav items={STUDY_NAV} active="/revision" />
      <div className="wh">
        <div>
          <div className="eb">Spaced review · +1, +3, +7, +21 days</div>
          <h2 className="t">Revision</h2>
        </div>
        <span className="sp" />
        <Segmented
          options={['Today', 'Week', 'All'] as const}
          value={view}
          onChange={setView}
          label="Revision range"
        />
        <Add label="Topic" />
      </div>

      <div className="dr" style={{ marginTop: 0 }}>
        {DAYS.map((day) => (
          <Chip key={day.label} tone={day.tone}>
            {day.label}
          </Chip>
        ))}
        <span className="sp" />
        <span className="eb">9 reviews this week · 7 of 16 topics revised</span>
      </div>

      <div className="cols a21" style={{ marginTop: 0 }}>
        <Panel style={{ margin: 0 }}>
          <h3>Due today</h3>
          {DUE.map((item) => (
            <div className="rw" key={item.title}>
              <span className="g1">
                {item.title}
                <small>{item.meta}</small>
              </span>
              <span className="cf" role="img" aria-label={`Confidence ${item.confidence} of 5`}>
                {Array.from({ length: 5 }, (_, index) => (
                  <i key={index} className={index < item.confidence ? 'on' : undefined} />
                ))}
              </span>
              <Pill
                small
                onClick={() => setReviewed((state) => ({ ...state, [item.title]: true }))}
              >
                {reviewed[item.title] ? 'Reviewed' : 'Reviewed'}
              </Pill>
            </div>
          ))}
          <h3 style={{ marginTop: 22 }}>Tomorrow</h3>
          <div className="rw c">
            <span className="g1">
              TCP handshake <span className="eb">· Networks</span>
            </span>
            <Chip tone="am">Tomorrow</Chip>
          </div>
        </Panel>

        <Panel style={{ margin: 0 }}>
          <h3>Topic progress</h3>
          {TOPICS.map((topic) => (
            <div className="rw c" key={topic.title}>
              <span className="g1">
                {topic.title}
                <small>{topic.meta}</small>
                <Progress percent={topic.percent} />
              </span>
            </div>
          ))}
          <p className="eb" style={{ marginTop: 16 }}>
            Rate confidence after each review. Low scores come back sooner.
          </p>
        </Panel>
      </div>
    </>
  );
}
