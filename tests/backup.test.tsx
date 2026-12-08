import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { SettingsPage } from '../src/pages/SettingsPage';
import { AppStoreProvider, KEYS } from '../src/store/AppStore';
import { AccountProfileProvider } from '../src/features/sync/AccountProfile';
import {
  clearAllData,
  exportBackup,
  importGuestProfileIntoActive,
  importBackup,
  restoreSnapshot,
  type Backup,
} from '../src/store/backup';
import { EXAM_TIMETABLE_KEY } from '../src/store/examTimetable';
import { MATERIALS_KEY, materialBlobs } from '../src/store/materials';
import { TIMER_STORAGE_KEY } from '../src/features/timer/usePomodoro';
import { setActiveStorageProfile, storageForProfile } from '../src/lib/safeStorage';
import { createArchive } from '../src/store/archive';

afterEach(() => {
  setActiveStorageProfile(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function backupFile(data: Record<string, unknown>): File {
  const file = new File(['backup'], 'backup.json', { type: 'application/json' });
  const backup: Backup = {
    app: 'studydesk',
    schemaVersion: 1,
    exportedAt: '2026-09-26T00:00:00.000Z',
    data,
  };
  Object.defineProperty(file, 'text', { value: async () => JSON.stringify(backup) });
  return file;
}

describe('backup data integrity', () => {
  // The archive manifest must record the real app version (vite.config.ts
  // derives VITE_APP_VERSION from package.json) so recovery tooling can
  // identify which StudyDesk produced a backup.
  it('stamps the archive app version from package.json', async () => {
    const pkg = (await import('../package.json')).default;
    expect(pkg.version).toMatch(/^\d+\.\d+/);
    expect(import.meta.env.VITE_APP_VERSION).toBe(pkg.version);

    const blob = await createArchive(exportBackup().data, import.meta.env.VITE_APP_VERSION);
    expect(blob.size).toBeGreaterThan(0);
  });

  // Prevent a signed-in account's export and clear-data actions from reading or deleting another profile.
  it('exports and clears only the active account profile', () => {
    storageForProfile('account-a').setItem(
      KEYS.tasks,
      JSON.stringify({ v: 2, data: [{ id: 'a' }] }),
    );
    storageForProfile('account-b').setItem(
      KEYS.tasks,
      JSON.stringify({ v: 2, data: [{ id: 'b' }] }),
    );
    setActiveStorageProfile('account-b');

    expect(exportBackup().data[KEYS.tasks]).toEqual({ v: 2, data: [{ id: 'b' }] });
    clearAllData();

    expect(storageForProfile('account-b').getItem(KEYS.tasks)).toBeNull();
    expect(storageForProfile('account-a').getItem(KEYS.tasks)).toContain('"id":"a"');
  });

  // Prevent guest data from being uploaded implicitly or overwriting account records during explicit import.
  it('merges guest records only after explicit import while preserving both profiles and copying attachments', async () => {
    const guestStorage = storageForProfile(null);
    const accountStorage = storageForProfile('account-a');
    guestStorage.setItem(
      KEYS.tasks,
      JSON.stringify({ v: 2, data: [{ id: 'collision', title: 'Guest' }, { id: 'guest-only' }] }),
    );
    accountStorage.setItem(
      KEYS.tasks,
      JSON.stringify({ v: 2, data: [{ id: 'collision', title: 'Account' }] }),
    );
    const guestMaterials = {
      v: 1,
      data: {
        subjects: [],
        folders: [],
        files: [{ id: 'guest-file', blobId: 'guest-blob', name: 'handout.txt' }],
      },
    };
    guestStorage.setItem(MATERIALS_KEY, JSON.stringify(guestMaterials));

    const copied = new Map<string, Blob>();
    const guestBlobs = {
      put: vi.fn(async (id: string) => id),
      get: vi.fn(async (id: string) => (id === 'guest-blob' ? new Blob(['handout']) : undefined)),
      delete: vi.fn(async () => undefined as undefined),
      listIds: vi.fn(async () => ['guest-blob']),
      replaceAll: vi.fn(async () => undefined),
    };
    const accountBlobs = {
      put: vi.fn(async (id: string, blob: Blob) => {
        copied.set(id, blob);
        return id;
      }),
      get: vi.fn(async (id: string) => copied.get(id)),
      delete: vi.fn(async (id: string) => {
        copied.delete(id);
        return undefined;
      }),
      listIds: vi.fn(async () => [...copied.keys()]),
      replaceAll: vi.fn(async () => undefined),
    };
    const forProfile = vi
      .spyOn(materialBlobs, 'forProfile')
      .mockImplementation((profileId) => (profileId === null ? guestBlobs : accountBlobs));
    setActiveStorageProfile('account-a');

    const result = await importGuestProfileIntoActive();

    const mergedTasks = JSON.parse(accountStorage.getItem(KEYS.tasks)!).data;
    expect(mergedTasks).toEqual([{ id: 'collision', title: 'Account' }, { id: 'guest-only' }]);
    const mergedMaterials = JSON.parse(accountStorage.getItem(MATERIALS_KEY)!);
    expect(mergedMaterials.data.files).toHaveLength(1);
    expect(mergedMaterials.data.files[0].id).toBe('guest-file');
    expect(mergedMaterials.data.files[0].blobId).not.toBe('guest-blob');
    expect(copied.get(mergedMaterials.data.files[0].blobId)).toBeInstanceOf(Blob);
    expect(JSON.parse(guestStorage.getItem(KEYS.tasks)!).data[0].title).toBe('Guest');
    expect(JSON.parse(guestStorage.getItem(MATERIALS_KEY)!)).toEqual(guestMaterials);
    expect(forProfile).toHaveBeenCalledWith(null);
    expect(forProfile).toHaveBeenCalledWith('account-a');
    expect(result.attachments).toBe(1);
  });

  it('round-trips all backup keys and clears all namespaced data', async () => {
    // Exams, material metadata and timer stats were omitted; clear-all also left feature flags behind.
    const expected: Record<string, unknown> = {
      [KEYS.tasks]: [{ id: 'task-1', title: 'Review' }],
      [KEYS.deadlines]: [{ id: 'deadline-1', title: 'Essay' }],
      [KEYS.timetable]: [{ id: 'class-1', subject: 'Physics' }],
      [KEYS.notes]: [{ id: 'note-1', title: 'Notes' }],
      [KEYS.planner]: [{ id: 'planner-1', title: 'Study' }],
      [KEYS.revisionPlans]: [
        {
          id: 'revision-1',
          title: 'Calculus final',
          examAt: '2026-10-20T09:00',
          subjectIds: ['math'],
          materialIds: ['file-1'],
          targetSessionMinutes: 45,
          sessions: [
            {
              id: 'revision-session-1',
              subjectId: 'math',
              materialIds: ['file-1'],
              scheduledDate: '2026-10-19',
              scheduledTime: '09:00',
              durationMinutes: 45,
              completed: true,
              completedAt: '2026-10-19T10:00:00.000Z',
              createdAt: '2026-10-01T10:00:00.000Z',
              updatedAt: '2026-10-19T10:00:00.000Z',
            },
          ],
          status: 'completed',
          createdAt: '2026-10-01T10:00:00.000Z',
          updatedAt: '2026-10-19T10:00:00.000Z',
        },
      ],
      [KEYS.calendarEvents]: [
        {
          id: 'event-1',
          uid: 'event@example.test',
          title: 'Study group',
          description: 'Review chapters',
          location: 'Library',
          startDate: '2026-10-20',
          endDate: '2026-10-20',
          allDay: false,
          startTime: '10:00',
          endTime: '11:00',
          createdAt: '2026-10-01T00:00:00.000Z',
          updatedAt: '2026-10-01T00:00:00.000Z',
        },
      ],
      [KEYS.semesterTemplates]: [
        {
          id: 'template-1',
          name: 'Autumn 2026',
          timetable: [
            {
              day: 1,
              startTime: '09:00',
              endTime: '10:00',
              subject: 'Physics',
              room: 'B-204',
              note: '',
            },
          ],
          createdAt: '2026-10-01T00:00:00.000Z',
          updatedAt: '2026-10-01T00:00:00.000Z',
        },
      ],
      [KEYS.settings]: { theme: 'dark' },
      [EXAM_TIMETABLE_KEY]: [{ id: 'exam-1', subject: 'Calculus' }],
      [MATERIALS_KEY]: { v: 1, data: { subjects: [], folders: [], files: [] } },
      [TIMER_STORAGE_KEY]: { day: '2026-09-26', completed: 2, focusSeconds: 3000 },
    };
    for (const [key, value] of Object.entries(expected))
      localStorage.setItem(key, JSON.stringify(value));
    localStorage.setItem('studydesk.migratedFromFlatKeys', 'true');
    localStorage.setItem('studydesk.featureFlag', 'true');
    localStorage.setItem('studydesk_tasks', 'legacy rollback copy');

    const backup = exportBackup();
    expect(backup.data).toEqual(expected);
    clearAllData();
    expect(Object.keys(localStorage).filter((key) => key.startsWith('studydesk.'))).toEqual([]);
    expect(localStorage.getItem('studydesk_tasks')).toBe('legacy rollback copy');

    const result = await importBackup(backupFile(backup.data));
    expect(result.ok).toBe(true);
    for (const [key, value] of Object.entries(expected)) {
      expect(JSON.parse(localStorage.getItem(key)!)).toEqual(value);
    }
  });

  it('still imports a legacy six-key backup', async () => {
    // Adding feature-specific backup keys must not invalidate backups made before those features existed.
    const legacyKeys = [
      KEYS.tasks,
      KEYS.deadlines,
      KEYS.timetable,
      KEYS.notes,
      KEYS.planner,
      KEYS.settings,
    ];
    const legacyData = Object.fromEntries(
      legacyKeys.map((key) => [key, key === KEYS.settings ? { theme: 'light' } : []]),
    );
    const result = await importBackup(backupFile(legacyData));
    expect(result).toMatchObject({ ok: true, keys: 6 });
    for (const [key, value] of Object.entries(legacyData))
      expect(JSON.parse(localStorage.getItem(key)!)).toEqual(value);
  });

  it('clears StudyDesk feature flags outside the backup whitelist', () => {
    // Flag keys are intentionally excluded from export but still belong to Clear all data.
    localStorage.setItem('studydesk.migratedFromFlatKeys', 'true');
    localStorage.setItem('studydesk.sampleTermLoaded', 'true');
    clearAllData();
    expect(localStorage.getItem('studydesk.migratedFromFlatKeys')).toBeNull();
    expect(localStorage.getItem('studydesk.sampleTermLoaded')).toBeNull();
  });

  it('restores the pre-import value when Undo import is clicked', async () => {
    // Import previously overwrote user data without a rollback path.
    const oldMetadata = JSON.stringify({
      v: 1,
      data: { subjects: [{ id: 'old' }], folders: [], files: [] },
    });
    const newMetadata = { v: 1, data: { subjects: [{ id: 'new' }], folders: [], files: [] } };
    localStorage.setItem(MATERIALS_KEY, oldMetadata);
    const reload = vi.fn();
    const scheduleReload = vi.spyOn(window, 'setTimeout');
    const cancelReload = vi.spyOn(window, 'clearTimeout');
    const testLocation = new Proxy(
      {},
      {
        get(_target, key) {
          return key === 'reload' ? reload : Reflect.get(window.location, key, window.location);
        },
      },
    );
    const testWindow = new Proxy(window, {
      get(target, property) {
        if (property === 'location') return testLocation;
        return Reflect.get(target, property, target);
      },
    });
    vi.stubGlobal('window', testWindow);
    let fileInput: HTMLInputElement | undefined;
    vi.spyOn(HTMLInputElement.prototype, 'click').mockImplementation(() => {
      fileInput = document.querySelector('input[type="file"]') ?? undefined;
    });

    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <AccountProfileProvider>
          <AppStoreProvider>
            <SettingsPage />
          </AppStoreProvider>
        </AccountProfileProvider>
      </MemoryRouter>,
    );
    await user.click(await screen.findByRole('button', { name: /Import backup/i }));
    // This undo test exercises the destructive path explicitly.
    await user.click(screen.getByRole('button', { name: 'Replace' }));
    await user.click(screen.getByRole('button', { name: /Choose backup and replace data/i }));
    if (!fileInput) throw new Error('Backup file picker was not opened.');
    const file = backupFile({ [MATERIALS_KEY]: newMetadata });
    fireEvent.change(fileInput, { target: { files: [file] } });

    const undoButton = await screen.findByRole('button', { name: 'Undo import' });
    let reloadCallIndex = -1;
    for (let index = scheduleReload.mock.calls.length - 1; index >= 0; index -= 1) {
      if (scheduleReload.mock.calls[index]?.[1] === 8000) {
        reloadCallIndex = index;
        break;
      }
    }
    const reloadTimeout = scheduleReload.mock.results[reloadCallIndex]?.value;
    expect(reloadCallIndex).toBeGreaterThanOrEqual(0);
    expect(scheduleReload.mock.calls[reloadCallIndex]).toEqual([expect.any(Function), 8000]);
    expect(reloadTimeout).toBeDefined();

    await user.click(undoButton);
    expect(localStorage.getItem(MATERIALS_KEY)).toBe(oldMetadata);
    expect(cancelReload).toHaveBeenCalledWith(reloadTimeout);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('restores missing keys as missing when restoring an import snapshot', async () => {
    // Undo must remove newly introduced values instead of leaving imported data behind.
    const result = await importBackup(backupFile({ [KEYS.notes]: [{ id: 'imported' }] }));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    restoreSnapshot(result.snapshot);
    expect(localStorage.getItem(KEYS.notes)).toBeNull();
  });
});
