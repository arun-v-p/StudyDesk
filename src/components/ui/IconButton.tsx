/**
 * IconButton.
 *
 * `aria-label` is a REQUIRED prop, so TypeScript refuses to compile an unnamed
 * icon button. The audited build had 31 of them and zero accessible names.
 *
 * Hit area is 40px (WCAG 2.5.8 minimum is 24px). Pair with the `.row-actions`
 * class so the control is reachable on touch, not just on hover.
 */
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  'aria-label': string;
  tone?: 'default' | 'danger';
  size?: 'sm' | 'md';
  children: ReactNode;
}

export function IconButton({
  tone = 'default',
  size = 'md',
  className = '',
  children,
  ...rest
}: IconButtonProps) {
  const sizeClass = size === 'sm' ? 'icon-btn--sm' : '';
  const toneClass = tone === 'danger' ? 'icon-btn--danger' : '';
  return (
    <button
      type="button"
      className={`icon-btn ${sizeClass} ${toneClass} ${className}`.trim()}
      {...rest}
    >
      {children}
    </button>
  );
}
