import { describe, expect, it } from 'vitest';
import { LIBRARY_NAV, PLAN_NAV, STUDY_NAV } from '../src/reference/Reference';
import { NAV_WORKSPACES } from '../src/components/layout/nav';

const paths = (items: readonly { path: string }[]) => items.map((item) => item.path);

describe('secondary navigation consistency', () => {
  it('matches the top-level Study and Library spaces', () => {
    const study = NAV_WORKSPACES.find((space) => space.label === 'Study');
    const library = NAV_WORKSPACES.find((space) => space.label === 'Library');

    // The first pill is the space's own primary page, not a secondary destination.
    expect(paths(STUDY_NAV).filter((path) => path !== study?.path)).toEqual(
      study?.destinations?.map((item) => item.path),
    );
    expect(paths(LIBRARY_NAV).filter((path) => path !== library?.path)).toEqual(
      library?.destinations?.map((item) => item.path),
    );
  });

  it('keeps Notes and Materials only under Library', () => {
    expect(paths(STUDY_NAV)).toEqual(['/timer', '/revision']);
    expect(paths(LIBRARY_NAV)).toEqual(['/notes', '/materials']);
    expect(paths(STUDY_NAV)).not.toContain('/notes');
    expect(paths(STUDY_NAV)).not.toContain('/materials');
  });

  it('does not duplicate destinations between sections', () => {
    const all = [...paths(PLAN_NAV), ...paths(STUDY_NAV), ...paths(LIBRARY_NAV)];
    expect(new Set(all).size).toBe(all.length);
  });
});
