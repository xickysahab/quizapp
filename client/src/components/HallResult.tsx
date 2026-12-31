import { Emblem } from './Emblem';
import Meter from './Meter';
import { useCountUp } from '../lib/live';
import { meterOrder, onColor } from '../lib/resultConfig';
import { u } from '../lib/stage';
import type { ResultConfig, ResultState, Tally } from '../types';

const Percent = ({ value, size }: { value: number; size: number }) => (
  <span className="font-serif font-semibold leading-none tabular-nums tracking-tight" style={{ fontSize: u(size) }}>
    {useCountUp(value, 2200)}
    <span style={{ fontSize: '0.62em' }}>%</span>
  </span>
);

const Alert = ({ state }: { state: ResultState }) => (
  <span
    className="inline-block whitespace-nowrap rounded-full px-5 py-1.5 font-bold tracking-[0.08em]"
    style={{ background: state.themeColor, color: onColor(state.themeColor), fontSize: u(1.45) }}
  >
    {state.letter} · {state.alert}
  </span>
);

const Count = ({ value, label }: { value: number; label: string }) => (
  <div className="counter self-center text-center" style={{ width: u(12.5) }}>
    <strong className="font-serif font-semibold leading-none tabular-nums" style={{ fontSize: u(3.4) }}>
      {value.toLocaleString('en-IN')}
    </strong>
    <span className="mt-2 font-medium text-soft" style={{ fontSize: u(1.45) }}>
      {label}
    </span>
  </div>
);

/** The last picture of the show: the whole hall as four percentages. No names, no ranks. */
export default function HallResult({ config, tally, people }: { config: ResultConfig; tally: Tally; people: number }) {
  const { chartType, options } = config;
  const order = meterOrder(options);
  const percent = (index: number) => tally.percentages[index] ?? 0;

  if (chartType === 'BAR_CHART') {
    return (
      <ul className="grid w-full content-center gap-7">
        {order.map((index) => (
          <li key={index} className="grid items-center gap-x-8" style={{ gridTemplateColumns: `1fr ${u(13)}` }}>
            <p className="flex items-center gap-5">
              <Alert state={options[index]} />
              <span className="font-medium" style={{ fontSize: u(1.75) }}>{options[index].text}</span>
            </p>
            <span className="row-span-2 text-right"><Percent value={percent(index)} size={6} /></span>
            <span className="mt-3 block overflow-hidden rounded-full bg-cyan-pale/60" style={{ height: u(3) }}>
              <span
                className="stage-fill block h-full w-full"
                style={{ '--p': percent(index) / 100, background: options[index].themeColor } as React.CSSProperties}
              />
            </span>
          </li>
        ))}
      </ul>
    );
  }

  if (chartType === 'PIE_CHART') {
    let start = 0;
    return (
      <div className="flex w-full items-center justify-center gap-16">
        <div className="relative grid shrink-0 place-items-center" style={{ width: u(36), height: u(36) }}>
          <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full -rotate-90" fill="none" aria-hidden="true">
            <circle cx="200" cy="200" r="194" stroke="var(--color-cyan)" strokeWidth="1.6" opacity="0.5" />
            <circle cx="200" cy="200" r="156" stroke="var(--color-cyan-pale)" strokeWidth="44" />
            <mask id="ring-sweep" maskUnits="userSpaceOnUse" x="0" y="0" width="400" height="400">
              <circle className="meter-sweep" cx="200" cy="200" r="156" pathLength={100} stroke="#fff" strokeWidth="50" />
            </mask>
            <g mask="url(#ring-sweep)">
              {order.map((index) => {
                const from = start;
                start += percent(index);
                return percent(index) > 0 ? (
                  <circle
                    key={index}
                    cx="200"
                    cy="200"
                    r="156"
                    pathLength={100}
                    stroke={options[index].themeColor}
                    strokeWidth="44"
                    strokeDasharray={`${Math.max(0.5, percent(index) - 0.6)} 200`}
                    strokeDashoffset={-from}
                  />
                ) : null;
              })}
            </g>
          </svg>
          <Emblem className="w-[52%]" />
        </div>
        <ul className="grid gap-6">
          {order.map((index) => (
            <li key={index} className="grid items-center gap-x-6" style={{ gridTemplateColumns: `${u(13)} 1fr` }}>
              <span className="row-span-2 text-right"><Percent value={percent(index)} size={6} /></span>
              <span><Alert state={options[index]} /></span>
              <span className="mt-1.5 font-medium leading-snug" style={{ fontSize: u(1.75), maxWidth: u(34) }}>
                {options[index].text}
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }

  return (
    <div className="grid w-full content-center justify-items-center">
      <div className="flex items-end justify-center gap-14">
        <Count value={people} label={people === 1 ? 'person' : 'people'} />
        <div style={{ width: u(39) }}>
          <Meter states={options} tally={tally} className="block w-full" />
        </div>
        <Count value={tally.total} label={tally.total === 1 ? 'answer' : 'answers'} />
      </div>
      <ul className="mt-4 grid w-full grid-cols-4 gap-6">
        {order.map((index) => (
          <li
            key={index}
            className="grid content-start justify-items-center gap-3 overflow-hidden bg-white px-5 pb-5 text-center shadow-card"
            style={{ borderRadius: u(1.6) }}
          >
            <span className="mb-1 w-[120%]" style={{ height: u(0.7), background: options[index].themeColor }} />
            <Percent value={percent(index)} size={5.8} />
            <Alert state={options[index]} />
            <p className="font-medium leading-snug" style={{ fontSize: u(1.45) }}>{options[index].text}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
