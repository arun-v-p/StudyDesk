import { useEffect, useRef, useState } from 'react';
import { NavLink } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAccountProfile } from '../../features/sync/AccountProfile';
import { useStore } from '../../store/AppStore';
import { IB, Icon, SafeLink } from '../../reference/Reference';
import { isSpaceActive, NAV_SPACES } from './nav';

/** The reference shell has a single horizontal rail; each section renders its
 *  own pill sub-navigation immediately below the header. */
function profileName(email?: string): string {
  return email?.split('@')[0] || 'Account';
}

export function Topbar({
  pathname,
}: {
  pathname: string;
  navOpen: boolean;
  onOpenNav: () => void;
  onOpenSearch: () => void;
}) {
  const { session } = useAccountProfile();
  const { settings, toast } = useStore();
  const [menuOpen, setMenuOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const menuRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target))
        setMenuOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  const signOut = async (scope: 'local' | 'global') => {
    setBusy(true);
    try {
      const { error } = (await supabase?.auth.signOut({ scope })) ?? { error: null };
      if (error) throw error;
      setMenuOpen(false);
    } catch (error) {
      toast({
        message: error instanceof Error ? error.message : 'Could not sign out.',
        tone: 'danger',
      });
    } finally {
      setBusy(false);
    }
  };

  const displayName =
    settings.displayName.trim() ||
    (session?.user.user_metadata?.full_name as string | undefined) ||
    profileName(session?.user.email);

  return (
    <>
      <header className="top">
        <b className="logo" aria-hidden="true" />
        <nav aria-label="Main">
          {NAV_SPACES.map((space) => {
            const active = isSpaceActive(space, pathname);
            return (
              <NavLink
                key={space.path}
                to={space.path}
                end={space.end}
                className={active ? 'on' : undefined}
                aria-current={active ? 'page' : undefined}
              >
                {space.label}
              </NavLink>
            );
          })}
        </nav>
        <IB
          label="Invite — community invitations are not available yet"
          title="Community invitations are not available yet"
          disabled
        >
          <Icon name="invite" />
        </IB>
        <IB
          label="Notifications — notifications are not available yet"
          title="Notifications are not available yet"
          disabled
        >
          <Icon name="bell" />
        </IB>
        <span className="me" ref={menuRef}>
          <i aria-hidden="true" />
          <button
            type="button"
            aria-label={`Account: ${displayName}`}
            aria-expanded={menuOpen}
            aria-controls="account-menu"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {displayName}
            <Icon name="chevron" />
          </button>
          {menuOpen && (
            <section className="me-popover" id="account-menu" aria-label="Account menu">
              <p>{session?.user.email ?? 'Signed in on this device'}</p>
              <div style={{ display: 'grid', gap: 4, marginBottom: 8 }}>
                <SafeLink to="/privacy" style={{ color: '#9b9aa0', fontSize: 12 }}>
                  Privacy Policy
                </SafeLink>
                <SafeLink to="/terms" style={{ color: '#9b9aa0', fontSize: 12 }}>
                  Terms of Service
                </SafeLink>
              </div>
              <PillAction busy={busy} onClick={() => void signOut('local')} label="Log out" />
              <PillAction
                busy={busy}
                onClick={() => void signOut('global')}
                label="Log out of all devices"
              />
            </section>
          )}
        </span>
      </header>
    </>
  );
}

function PillAction({
  label,
  onClick,
  busy,
}: {
  label: string;
  onClick: () => void;
  busy: boolean;
}) {
  return (
    <button type="button" className="pill d s" disabled={busy} onClick={onClick}>
      {label}
    </button>
  );
}
