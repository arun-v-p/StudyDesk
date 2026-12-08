import { useState } from 'react';
import { useStore } from '../store/AppStore';
import {
  clearAllData,
  downloadBackup,
  importBackup,
  pickBackupFile,
  restoreSnapshot,
} from '../store/backup';
import { loadSampleTerm } from '../store/seed';
import { selectDataCounts } from '../store/selectors';
import { useExamTimetable } from '../store/examTimetable';
import { useMaterials } from '../store/materials';
import {
  Chip,
  Panel,
  Pill,
  SafeLink as Link,
  SectionHead,
  Segmented,
} from '../reference/Reference';
import type { Settings } from '../types';

const IMPORT_TOAST_DURATION = 8000;
const SECTIONS = [
  'Backup & restore',
  'Academic setup',
  'Appearance',
  'Account & sync',
  'Preferences',
];
export function SettingsPage() {
  const { settings, updateSettings, toast, tasks, deadlines, timetable, notes, planner } =
    useStore();
  const exams = useExamTimetable();
  const materials = useMaterials();
  const [importMode, setImportMode] = useState<'Merge' | 'Replace'>('Merge');
  const [confirmRestore, setConfirmRestore] = useState(false);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const exportBackup = () => {
    try {
      void downloadBackup();
      toast({ message: 'Backup downloaded', tone: 'success' });
    } catch (error) {
      console.error(error);
      toast({ message: 'Export failed — see console', tone: 'danger' });
    }
  };

  const importSelected = () => {
    setConfirmRestore(false);
    void pickBackupFile().then((file) => {
      if (!file) return;
      void importBackup(file).then((result) => {
        if (!result.ok) {
          toast({ message: result.error, tone: 'danger', duration: 6000 });
          return;
        }
        let reloadTimeout: number | undefined;
        toast({
          message: `Imported ${result.keys} collection(s) — reloading`,
          tone: 'success',
          undoLabel: 'Undo import',
          duration: IMPORT_TOAST_DURATION,
          onUndo: () => {
            if (reloadTimeout != null) window.clearTimeout(reloadTimeout);
            void restoreSnapshot(result.snapshot).then(() => window.location.reload());
          },
        });
        reloadTimeout = window.setTimeout(() => window.location.reload(), IMPORT_TOAST_DURATION);
      });
    });
  };

  const setTheme = (theme: Settings['theme']) => updateSettings({ theme });

  const counts = selectDataCounts({
    tasks: tasks.items,
    deadlines: deadlines.items,
    timetable: timetable.items,
    notes: notes.items,
    planner: planner.items,
    exams: exams.items,
    materialFiles: materials.metadata.files,
  });

  const loadSample = () => {
    const result = loadSampleTerm('replace', true);
    if (result.ok) {
      toast({ message: 'Sample term loaded — reloading', tone: 'success' });
      window.setTimeout(() => window.location.reload(), 700);
    }
  };

  const clearData = () => {
    setConfirmClear(false);
    clearAllData();
    toast({ message: 'All local data cleared — reloading', tone: 'info' });
    window.setTimeout(() => window.location.reload(), 700);
  };

  return (
    <>
      <div className="wh">
        <div>
          <div className="eb">Account &amp; preferences</div>
          <h2 className="t">Settings</h2>
        </div>
        <span className="sp" />
      </div>

      <div className="cols at" style={{ marginTop: 0 }}>
        <Panel style={{ margin: 0, alignSelf: 'start' }}>
          {SECTIONS.map((section, index) => (
            <div
              className="rw c"
              key={section}
              style={
                (index === 0 && !preferencesOpen) || (section === 'Preferences' && preferencesOpen)
                  ? { outline: '1px solid #ffb02e' }
                  : undefined
              }
              role={section === 'Preferences' ? 'button' : undefined}
              tabIndex={section === 'Preferences' ? 0 : undefined}
              aria-label={section === 'Preferences' ? 'Preferences' : undefined}
              onClick={
                section === 'Preferences' ? () => setPreferencesOpen((open) => !open) : undefined
              }
              onKeyDown={
                section === 'Preferences'
                  ? (event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        setPreferencesOpen((open) => !open);
                      }
                    }
                  : undefined
              }
            >
              {section}
            </div>
          ))}
        </Panel>

        <div style={{ display: 'grid', gap: 16, minWidth: 0 }}>
          <Panel style={{ margin: 0 }}>
            <SectionHead title="Backup & restore" style={{ marginBottom: 6 }} />
            <span className="eb">Your data lives on this device. Back up regularly.</span>
            <p style={{ marginTop: 12 }}>
              <Pill onClick={exportBackup}>Export backup</Pill>{' '}
              <Pill dark onClick={() => setConfirmRestore(true)}>
                Import backup
              </Pill>
            </p>
            {confirmRestore && (
              <aside className="dw" style={{ marginTop: 12 }}>
                <p style={{ color: '#f2f1ee' }}>Replace all StudyDesk data?</p>
                <p style={{ marginTop: 8 }}>
                  Restoring replaces the current profile’s records and attachments. Export a backup
                  first if you may need the current data.
                </p>
                <p style={{ marginTop: 12 }}>
                  <Pill onClick={importSelected}>Choose backup and replace data</Pill>{' '}
                  <Pill dark onClick={() => setConfirmRestore(false)}>
                    Cancel
                  </Pill>
                </p>
              </aside>
            )}
            <div className="dr" style={{ marginTop: 14 }}>
              <span className="eb">On import</span>
              <Segmented
                options={['Merge', 'Replace'] as const}
                value={importMode}
                onChange={setImportMode}
                label="Import mode"
              />
            </div>
          </Panel>

          <Panel style={{ margin: 0 }}>
            <h3>Subjects</h3>
            {materials.metadata.subjects.length === 0 ? (
              <p className="text-subtle py-1 text-sm">No subjects yet.</p>
            ) : (
              materials.metadata.subjects.map((subject) => (
                <div className="rw c" key={subject.id}>
                  <span className="g1">{subject.name}</span>
                </div>
              ))
            )}
          </Panel>

          <div className="cols a11" style={{ margin: 0 }}>
            <Panel style={{ margin: 0 }}>
              <h3>Appearance</h3>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3,1fr)',
                  gap: 12,
                  marginTop: 12,
                }}
              >
                <button
                  type="button"
                  className={`tile${settings.theme === 'dark' ? 'on' : ''}`}
                  style={{
                    background:
                      'radial-gradient(circle at 80% 40%,rgba(255,170,50,.7),transparent 50%),#0d1118',
                  }}
                  onClick={() => setTheme('dark')}
                >
                  Dark
                </button>
                <button
                  type="button"
                  className={`tile${settings.theme === 'light' ? 'on' : ''}`}
                  style={{ background: '#e9e8e4', color: '#111' }}
                  onClick={() => setTheme('light')}
                >
                  Light
                </button>
                <button
                  type="button"
                  className={`tile${settings.theme === 'system' ? 'on' : ''}`}
                  style={{ background: 'linear-gradient(110deg,#0d1118 50%,#e9e8e4 50%)' }}
                  onClick={() => setTheme('system')}
                >
                  System
                </button>
              </div>
            </Panel>

            <Panel style={{ margin: 0 }}>
              <h3>Account &amp; sync</h3>
              <label className="f">
                Name
                <input
                  value={settings.displayName}
                  placeholder="Arun"
                  onChange={(event) => updateSettings({ displayName: event.target.value })}
                />
              </label>
              <p>
                <Chip tone="lo">Cloud sync optional · off</Chip>
              </p>
              <p style={{ marginTop: 12 }}>
                <Link className="pill d s" to="/login">
                  Continue with Google
                </Link>{' '}
                <Link className="pill d s" to="/login">
                  Email link
                </Link>
              </p>
              <label className="rw c">
                <span className="g1">Week starts Monday</span>
                <input
                  type="checkbox"
                  checked={settings.weekStartsOn === 1}
                  onChange={(event) =>
                    updateSettings({ weekStartsOn: event.target.checked ? 1 : 0 })
                  }
                />
              </label>
            </Panel>
          </div>

          {preferencesOpen && (
            <Panel style={{ margin: 0 }}>
              <h3>Preferences</h3>
              <span className="eb">Records on this device</span>
              <dl
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3,1fr)',
                  gap: 8,
                  marginTop: 12,
                }}
              >
                {(
                  [
                    ['Active Tasks', counts.activeTasks],
                    ['Completed Tasks', counts.completedTasks],
                    ['Active Deadlines', counts.activeDeadlines],
                    ['Completed Deadlines', counts.completedDeadlines],
                    ['Classes', counts.classes],
                    ['Notes', counts.notes],
                    ['Planner Entries', counts.plannerEntries],
                    ['Exams', counts.exams],
                    ['Material Files', counts.materialFiles],
                  ] as const
                ).map(([label, count]) => (
                  <div key={label}>
                    <dt className="eb">{label}</dt>
                    <dd style={{ margin: 0, fontSize: 22 }}>{count}</dd>
                  </div>
                ))}
              </dl>
              {Object.values(counts).every((count) => count === 0) && (
                <p role="status" className="eb" style={{ marginTop: 12 }}>
                  No local study records yet. Create records or import a backup to see them counted
                  here.
                </p>
              )}
              <p style={{ marginTop: 16 }}>
                <Pill dark onClick={loadSample} small>
                  Load sample term
                </Pill>{' '}
                <Pill dark small onClick={() => setConfirmClear((open) => !open)}>
                  Clear all data
                </Pill>
              </p>
              {confirmClear && (
                <p style={{ marginTop: 8 }}>
                  Removes all StudyDesk data from this profile, including exams, materials and timer
                  stats.{' '}
                  <Pill onClick={clearData} small>
                    Delete everything
                  </Pill>
                </p>
              )}
            </Panel>
          )}
        </div>
      </div>
    </>
  );
}
