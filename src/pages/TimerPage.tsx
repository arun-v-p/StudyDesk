import { useState, type CSSProperties } from 'react';
import { usePomodoro, type TimerMode } from '../features/timer/usePomodoro';
import { useStore } from '../store/AppStore';
import {
  Chip,
  Hero,
  Icon,
  Panel,
  Pill,
  Progress,
  STUDY_NAV,
  SectionHead,
  SectionNav,
  Segmented,
  type Tone,
} from '../reference/Reference';

const MODES: readonly TimerMode[] = ['focus', 'shortBreak', 'longBreak'];
const MODE_LABEL: Record<TimerMode, 'Focus' | 'Short break' | 'Long break'> = {
  focus: 'Focus',
  shortBreak: 'Short break',
  longBreak: 'Long break',
};
const PRESETS = ['25/5', '50/10', '15/3', 'Custom'] as const;

const SUBJECT_TIME = [
  { subject: 'OS', percent: 70, label: '35m' },
  { subject: 'DS', percent: 50, label: '25m' },
  { subject: 'Networks', percent: 50, label: '25m' },
];

const HISTORY: { title: string; tone: Tone }[] = [
  { title: 'OS · Deadlocks', tone: 'im' },
  { title: 'DS · Trees', tone: 'im' },
  { title: 'Networks · Subnetting', tone: 'im' },
];

export function TimerPage() {
  const { tasks, toast } = useStore();
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>('25/5');
  const [linkedId, setLinkedId] = useState('');
  const timer = usePomodoro({
    onComplete: (mode) =>
      toast({ message: `${MODE_LABEL[mode]} session complete`, tone: 'success' }),
  });

  const minutes = String(timer.minutes).padStart(2, '0');
  const seconds = String(timer.seconds).padStart(2, '0');
  const goalMinutes = 180;
  const goalPercent = Math.min(100, Math.round((timer.focusSecondsToday / 60 / goalMinutes) * 100));
  const goalHours = Math.floor(timer.focusSecondsToday / 3600);
  const goalMins = Math.floor((timer.focusSecondsToday % 3600) / 60);

  return (
    <>
      <SectionNav items={STUDY_NAV} active="/timer" />
      <Hero
        eyebrow="Deep work"
        title="Focus Timer"
        actions={
          <Segmented
            options={MODES}
            value={timer.mode}
            onChange={(mode) => timer.switchMode(mode)}
            label="Timer mode"
            labelFor={(mode) => MODE_LABEL[mode]}
          />
        }
      />

      <div className="cols a21" style={{ marginTop: 0 }}>
        <section
          className="gl m1"
          style={{
            minHeight: 540,
            textAlign: 'center',
            background:
              'radial-gradient(circle at 50% 52%, rgba(255,170,50,.4), transparent 52%), linear-gradient(150deg,#33404f,#0d1118 70%)',
          }}
        >
          <div style={{ display: 'flex', gap: 12, alignItems: 'flex-end', textAlign: 'left' }}>
            <label className="f g1" style={{ margin: 0 }}>
              Linked to
              <select value={linkedId} onChange={(event) => setLinkedId(event.target.value)}>
                <option value="">None</option>
                {tasks.items.map((task) => (
                  <option key={task.id} value={task.id}>
                    {task.title}
                  </option>
                ))}
              </select>
            </label>
            <Segmented
              options={PRESETS}
              value={preset}
              onChange={(next) => {
                setPreset(next);
                if (next === '25/5') timer.switchMode('focus');
              }}
              label="Pomodoro preset"
            />
          </div>

          <div style={{ display: 'grid', placeItems: 'center', marginTop: 22 }}>
            <div
              className="ring"
              style={{ '--p': Math.round(timer.progress * 100) } as CSSProperties}
            >
              <b>
                {minutes}:{seconds}
              </b>
            </div>
          </div>
          <p style={{ color: '#c9c8cc', margin: '14px 0' }}>
            Session {timer.sessionsToday + 1} of 4 · keeps running on other pages
          </p>
          <div style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
            <Pill onClick={timer.start}>Start</Pill>
            <Pill dark onClick={timer.pause}>
              Pause
            </Pill>
            <Pill dark onClick={timer.reset}>
              Reset
            </Pill>
          </div>
          <p className="eb">Space to start / pause</p>
        </section>

        <div>
          <Panel style={{ marginTop: 0 }}>
            <SectionHead
              title="Daily goal"
              meta={`${goalHours}h ${goalMins}m of 3h`}
              style={{ marginBottom: 8 }}
            />
            <Progress percent={goalPercent} />
          </Panel>

          <Panel>
            <h3>Time by subject · today</h3>
            {SUBJECT_TIME.map((item) => (
              <div className="hb" key={item.subject}>
                <span>{item.subject}</span>
                <Progress percent={item.percent} />
                <span>{item.label}</span>
              </div>
            ))}
          </Panel>

          <Panel>
            <h3>Session history</h3>
            {HISTORY.map((item) => (
              <div className="rw c" key={item.title}>
                <Icon name="clock" />
                <span className="g1">{item.title}</span>
                <Chip tone={item.tone}>25 min</Chip>
              </div>
            ))}
          </Panel>
        </div>
      </div>
    </>
  );
}
