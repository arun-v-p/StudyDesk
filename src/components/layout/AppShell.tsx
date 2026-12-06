import { useCallback, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { SearchPalette } from '../SearchPalette';
import { useStore } from '../../store/AppStore';
import { downloadBackup, importBackup, pickBackupFile, restoreSnapshot } from '../../store/backup';
import { storage } from '../../lib/safeStorage';

const IMPORT_TOAST_DURATION = 8000;

export function AppShell() {
  const [navOpen, setNavOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [storagePercent, setStoragePercent] = useState(0);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const { pathname } = useLocation();
  const { toast, storageError, dismissStorageError } = useStore();

  const closeNav = useCallback(() => setNavOpen(false), []);

  // Close the drawer on route change.
  useEffect(() => {
    setNavOpen(false);
  }, [pathname]);

  useEffect(() => {
    const announce = () => setUpdateAvailable(true);
    window.addEventListener('studydesk:update-available', announce);
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.getRegistration().then((registration) => {
        if (registration?.waiting && navigator.serviceWorker.controller) announce();
      });
    }
    return () => window.removeEventListener('studydesk:update-available', announce);
  }, []);

  // ⌘K / Ctrl+K opens search.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Storage meter, so a quota problem is visible before it bites.
  useEffect(() => {
    const measure = () =>
      setStoragePercent((storage.bytesUsed('studydesk') / (5 * 1024 * 1024)) * 100);
    measure();
    window.addEventListener('storage', measure);
    const id = window.setInterval(measure, 5000);
    return () => {
      window.removeEventListener('storage', measure);
      window.clearInterval(id);
    };
  }, []);

  const onExport = useCallback(() => {
    try {
      void downloadBackup();
      toast({ message: 'Backup downloaded', tone: 'success' });
    } catch (err) {
      console.error(err);
      toast({ message: 'Export failed — see console', tone: 'danger' });
    }
  }, [toast]);

  const onImport = useCallback(() => {
    if (
      !window.confirm(
        'Restoring replaces all current StudyDesk records and attachments in this browser. Choose a backup only if you want to continue.',
      )
    )
      return;
    void pickBackupFile().then((file) => {
      if (!file) return;
      return importBackup(file).then((res) => {
        if (res.ok) {
          let reloadTimeout: number | undefined;
          toast({
            message: `Imported ${res.keys} collection(s) — reloading`,
            tone: 'success',
            undoLabel: 'Undo import',
            duration: IMPORT_TOAST_DURATION,
            onUndo: () => {
              if (reloadTimeout != null) window.clearTimeout(reloadTimeout);
              void restoreSnapshot(res.snapshot).then(() => window.location.reload());
            },
          });
          reloadTimeout = window.setTimeout(() => window.location.reload(), IMPORT_TOAST_DURATION);
        } else {
          toast({ message: res.error, tone: 'danger', duration: 6000 });
        }
      });
    });
  }, [toast]);

  const onApplyUpdate = useCallback(async () => {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      const waiting = registration?.waiting;
      if (!waiting) {
        setUpdateAvailable(false);
        return;
      }
      navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), {
        once: true,
      });
      waiting.postMessage({ type: 'SKIP_WAITING' });
    } catch (error) {
      console.error('[studydesk] could not activate app update', error);
      toast({
        message: 'Could not apply the app update. Reload when online to try again.',
        tone: 'danger',
      });
    }
  }, [toast]);

  return (
    <div className="bg-bg text-fg min-h-screen overflow-x-clip">
      <Sidebar
        open={navOpen}
        onClose={closeNav}
        onExport={onExport}
        onImport={onImport}
        storagePercent={storagePercent}
      />

      <div className="app-shell-content lg:pl-[220px]">
        <Topbar
          pathname={pathname}
          navOpen={navOpen}
          onOpenNav={() => setNavOpen(true)}
          onOpenSearch={() => setSearchOpen(true)}
        />

        {updateAvailable && (
          <div
            role="status"
            className="border-accent/40 bg-accent-soft flex flex-wrap items-center gap-3 border-b px-4 py-2.5 text-sm sm:px-7"
          >
            <span className="text-fg flex-1">A StudyDesk update is ready to install.</span>
            <button
              type="button"
              className="btn btn--primary !min-h-8 !py-1 !text-xs"
              onClick={onApplyUpdate}
            >
              Update app
            </button>
            <button
              type="button"
              className="btn btn--ghost !min-h-8 !py-1 !text-xs"
              onClick={() => setUpdateAvailable(false)}
            >
              Later
            </button>
          </div>
        )}

        {storageError && (
          <div
            role="alert"
            className="border-danger/40 bg-danger-soft text-danger border-b px-4 py-2.5 text-sm sm:px-7"
          >
            <div className="flex items-start gap-2">
              <span className="flex-1">{storageError}</span>
              <button
                type="button"
                onClick={dismissStorageError}
                className="rounded px-1.5 text-xs font-bold hover:underline"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-7 lg:py-8">
          <Outlet />
        </main>
        <footer className="border-border mx-auto flex w-full max-w-6xl flex-wrap gap-x-5 gap-y-2 border-t px-4 py-4 text-xs sm:px-7">
          <NavLink to="/privacy" className="text-muted hover:text-fg underline underline-offset-2">
            Privacy Policy
          </NavLink>
          <NavLink to="/terms" className="text-muted hover:text-fg underline underline-offset-2">
            Terms of Service
          </NavLink>
        </footer>
      </div>

      <SearchPalette open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}
