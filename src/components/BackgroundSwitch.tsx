import {useId} from 'react';
import type {Background} from '../types';
import {background, useBackground} from '../lib/background';

const OPTIONS: [Background, string][] = [['colour', 'Colour'], ['dark', 'Dark']];

/** Colour or dark background, for the avatars that come on both. The whole site follows the choice. */
export function BackgroundSwitch({onAhead}: {onAhead?: (next: Background) => void}) {
  const on = useBackground();
  const name = useId();
  return (
    <fieldset className="background-switch">
      <legend>Background</legend>
      <div>
        {OPTIONS.map(([value, label]) => (
          <label key={value} onPointerEnter={() => value !== on && onAhead?.(value)}>
            <input type="radio" name={name} value={value} checked={on === value} onChange={() => background.set(value)} />
            <span><i className={`swatch is-${value}`} aria-hidden="true" />{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
