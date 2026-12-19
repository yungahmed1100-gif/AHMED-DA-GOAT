import { useState, type FormEvent, type Ref } from 'react';
import { FIXTURES } from './wall/fixtures';

interface FixturePanelProps {
  ref: Ref<HTMLFormElement>;
  onSwitch: (index: number, isOn: boolean) => void;
  onDim: (level: number) => void;
  onReset: () => void;
}

const MIN_DIM = 5;
const MAX_DIM = 100;

export function FixturePanel({ ref, onSwitch, onDim, onReset }: FixturePanelProps) {
  const [isOn, setIsOn] = useState<readonly boolean[]>(FIXTURES.map(({ isOnByDefault }) => isOnByDefault));
  const [dimmer, setDimmer] = useState(MAX_DIM);
  const [message, setMessage] = useState('');

  const toggle = (index: number, next: boolean) => {
    setIsOn((current) => current.map((value, position) => (position === index ? next : value)));
    setMessage(`${FIXTURES[index].label} ${next ? 'on' : 'off'}.`);
    onSwitch(index, next);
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
      className="pointer-events-auto w-full rounded-2xl bg-wall/55 p-5 text-chalk ring-1 ring-chalk/15 backdrop-blur-xl min-[860px]:w-[268px]"
    >
      <fieldset>
        <legend className="mb-2 font-sign text-lg">Fixtures</legend>
        {FIXTURES.map(({ id, label, colorName, css }, index) => (
          <label key={id} className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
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
      </fieldset>

      <div className="mt-2 flex items-center justify-between text-sm">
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
        <p className="text-xs leading-relaxed text-mist">Drag a bar to move it, or its end to turn it.</p>
        <button type="submit" className="-mr-2 min-h-11 shrink-0 px-2 text-sm underline underline-offset-4 hover:text-ice">
          Reset
        </button>
      </div>
      <p role="status" className="sr-only">{message}</p>
    </form>
  );
}
