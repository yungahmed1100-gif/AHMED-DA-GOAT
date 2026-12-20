import { useState, type FormEvent, type Ref } from 'react';
import { FIXTURES } from './wall/fixtures';

interface FixturePanelProps {
  ref: Ref<HTMLFormElement>;
  onSwitch: (index: number, isOn: boolean) => void;
  /** False with reduced motion: the headline then never changes, so it needs no switch. */
  hasMovingHeadline: boolean;
  onDecode: (isOn: boolean) => void;
  onDim: (level: number) => void;
  onReset: () => void;
}

const MIN_DIM = 5;
const MAX_DIM = 100;
const HEADLINE_COLOR = 'var(--color-mist)';
const ROW = 'flex min-h-11 cursor-pointer items-center gap-3 text-note';

export function FixturePanel({ ref, onSwitch, hasMovingHeadline, onDecode, onDim, onReset }: FixturePanelProps) {
  const [isOn, setIsOn] = useState<readonly boolean[]>(FIXTURES.map(({ isOnByDefault }) => isOnByDefault));
  const [isDecoding, setIsDecoding] = useState(true);
  const [dimmer, setDimmer] = useState(MAX_DIM);
  const [message, setMessage] = useState('');

  const toggle = (index: number, next: boolean) => {
    setIsOn((current) => current.map((value, position) => (position === index ? next : value)));
    setMessage(`${FIXTURES[index].label} ${next ? 'on' : 'off'}.`);
    onSwitch(index, next);
  };

  const toggleHeadline = (next: boolean) => {
    setIsDecoding(next);
    setMessage(`Headline ${next ? 'changing' : 'held'}.`);
    onDecode(next);
  };

  const dim = (value: number) => {
    setDimmer(value);
    onDim(value / MAX_DIM);
  };

  const reset = (event: FormEvent) => {
    event.preventDefault();
    setMessage('Fixtures back in place.');
    onReset();
  };

  return (
    <form
      ref={ref}
      aria-label="Lighting controls"
      onSubmit={reset}
      className="pointer-events-auto w-full rounded-2xl bg-wall/75 p-5 text-chalk ring-1 ring-chalk/15 backdrop-blur-xl min-[860px]:w-[268px]"
    >
      <fieldset>
        <legend className="mb-2 font-label text-2xl leading-none">Fixtures</legend>
        {FIXTURES.map(({ id, label, colorName, css }, index) => (
          <label key={id} className={ROW}>
            <input
              type="checkbox"
              role="switch"
              checked={isOn[index]}
              onChange={(event) => toggle(index, event.target.checked)}
              className="light-switch"
              style={{ '--light': css } as React.CSSProperties}
            />
            <span>{label}</span>
            <span className="ml-auto text-mist">{colorName}</span>
          </label>
        ))}
        {hasMovingHeadline && (
          <label className={ROW}>
            <input type="checkbox" role="switch" checked={isDecoding} onChange={(event) => toggleHeadline(event.target.checked)} className="light-switch" style={{ '--light': HEADLINE_COLOR } as React.CSSProperties} />
            <span>Headline</span>
            <span className="ml-auto text-mist">{isDecoding ? 'Changing' : 'Held'}</span>
          </label>
        )}
      </fieldset>

      <div className="mt-2 flex items-center justify-between text-note">
        <label htmlFor="dimmer">Dimmer</label>
        <output htmlFor="dimmer" className="text-mist tabular-nums">{dimmer}%</output>
      </div>
      <input
        id="dimmer"
        type="range"
        min={MIN_DIM}
        max={MAX_DIM}
        value={dimmer}
        onChange={(event) => dim(event.target.valueAsNumber)}
        className="dimmer"
      />

      <div className="mt-1 flex items-end justify-between gap-4">
        <p className="text-note text-mist">Drag a bar to move it, or its end to turn it.</p>
        <button type="submit" className="link shrink-0">
          Reset
        </button>
      </div>
      <p role="status" className="sr-only">{message}</p>
    </form>
  );
}
