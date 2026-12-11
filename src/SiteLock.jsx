import { useRef, useState } from 'react';
import { openMailbox } from './api.js';

const PIN_GATE = '5f30abb952c3f44ab13f342638f873830664ab2340678ce847f379552f7e935f';

async function hashText(value) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export default function SiteLock({ onUnlock }) {
  const [step, setStep] = useState('password');
  const [pending, setPending] = useState(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  const fieldRef = useRef(null);
  const codeStep = step === 'code';

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError(false);
    try {
      if (!codeStep) {
        const records = await openMailbox(value);
        if (!records) {
          setError(true);
          return;
        }
        setPending(records);
        setValue('');
        setStep('code');
        return;
      }
      const hash = await hashText(value);
      if (hash === PIN_GATE) onUnlock(pending);
      else setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="site-lock">
      <form className="lock-card" onSubmit={submit}>
        <p className="lock-kicker">CCS Billing</p>
        <h1>{codeStep ? 'Passcode' : 'Password'}</h1>
        <p>{codeStep ? 'Six digits to open the dashboard.' : 'Enter the password to continue.'}</p>
        {codeStep ? (
          <div className={`passcode${error ? ' bad' : ''}`} onMouseDown={() => fieldRef.current?.focus()}>
            {Array.from({ length: 6 }, (_, i) => (
              <span key={i} className={value[i] ? 'filled' : i === value.length ? 'on' : ''} />
            ))}
            <input
              key={step}
              ref={fieldRef}
              className="passcode-input"
              type="password"
              inputMode="numeric"
              value={value}
              autoFocus
              autoComplete="one-time-code"
              maxLength={6}
              aria-label="6-digit code"
              aria-invalid={error}
              onChange={(e) => {
                setValue(e.target.value.replace(/\D/g, '').slice(0, 6));
                setError(false);
              }}
            />
          </div>
        ) : (
          <input
            key={step}
            ref={fieldRef}
            className="lock-field"
            type="password"
            value={value}
            autoFocus
            autoComplete="current-password"
            aria-label="Password"
            aria-invalid={error}
            onChange={(e) => {
              setValue(e.target.value);
              setError(false);
            }}
          />
        )}
        {error && <p className="gate-error">{codeStep ? 'Wrong code.' : 'Wrong password.'}</p>}
        <button type="submit" className="lock-submit" disabled={busy || (codeStep ? value.length !== 6 : !value)}>
          {busy ? 'Checking…' : codeStep ? 'Unlock' : 'Continue'}
        </button>
      </form>
    </div>
  );
}
