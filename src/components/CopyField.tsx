import {useState} from 'react';
import {Icon} from './Icon';

/** An address to paste somewhere else, with a button that copies it. */
export function CopyField({label, value}: {label: string; value: string}) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="copy-field">
      <span>{label}</span>
      <code>{value}</code>
      <button
        className="button ghost small"
        aria-label={`Copy the address: ${label}`}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(value);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          } catch {
            /* Clipboard blocked: the address stays selectable. */
          }
        }}
      >
        <Icon name={copied ? 'check' : 'stack'} size={15} /> {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
