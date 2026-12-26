import {useId} from 'react';

/**
 * The library mark: a one-eyed avatar
 * on top of a stack of other profile pictures.
 */
export function LogoMark({size = 34}: {size?: number}) {
  const face = useId();
  return (
    <svg className="logo-mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
      <defs>
        <clipPath id={face}><circle cx="27" cy="37" r="21" /></clipPath>
      </defs>
      <circle className="logo-stack logo-stack-far" cx="43" cy="21" r="17.5" fill="none" stroke="var(--lime)" strokeWidth="3" opacity=".35" />
      <circle className="logo-stack" cx="35" cy="29" r="19.5" fill="var(--bg)" stroke="var(--lime)" strokeWidth="3" opacity=".7" />
      <circle cx="27" cy="37" r="22.5" fill="var(--bg)" />
      <circle cx="27" cy="37" r="21" fill="var(--lime)" />
      <g clipPath={`url(#${face})`} fill="var(--lime-ink)" stroke="var(--lime-ink)" strokeLinecap="round">
        <path d="M5 25 49 40" strokeWidth="2.6" fill="none" />
        <ellipse cx="35.5" cy="34.5" rx="6.8" ry="6.2" transform="rotate(18 35.5 34.5)" stroke="none" />
        <circle className="logo-eye" cx="18.5" cy="34" r="3.3" stroke="none" />
        <path d="M17.5 45.5Q25.5 52.5 35 46.5" strokeWidth="3" fill="none" />
      </g>
    </svg>
  );
}

/** Official TorBox cube symbol from torbox.app/brand-kit/torbox-symbol.svg. */
export function TorBoxMark({size = 20, className = ''}: {size?: number; className?: string}) {
  return (
    <svg className={className} viewBox="0 0 765.5 883.92" width={size} height={size} aria-hidden="true">
      <polygon fill="#00444D" points="382.74,441.95 382.74,883.92 0,662.93 0,220.97" />
      <polygon fill="#34BA90" points="765.5,220.97 765.5,662.93 382.74,883.92 382.74,441.95 505.62,371.01 589.46,322.62" />
      <polygon fill="#52A153" points="765.5,220.97 382.74,441.95 0,220.97 382.74,0" />
      <polygon fill="#FFFFFF" points="675.79,431.32 591.41,749.04 585.15,543.8 472.46,607.35 505.62,371.01 589.46,322.62 564.56,491.17" />
    </svg>
  );
}
