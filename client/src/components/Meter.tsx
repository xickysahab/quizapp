import { Figure } from './Emblem';
import { meterOrder } from '../lib/resultConfig';
import type { ResultState, Tally } from '../types';

const ARC = 'M100 500A400 400 0 0 1 900 500';

/**
 * The logo, read as a dial. Its thin arc carries the bead, the band under it is split
 * by the percentages, and the figure sits still in the middle.
 */
export default function Meter({ states, tally, className = '' }: { states: ResultState[]; tally: Tally; className?: string }) {
  let start = 0;
  const parts = meterOrder(states).map((index) => {
    const percent = tally.percentages[index] ?? 0;
    const part = { index, percent, start, color: states[index].themeColor };
    start += percent;
    return part;
  });

  // The bead rests in the middle of the strongest state, or between tied ones.
  const leading = parts.filter((part) => tally.leaders.includes(part.index));
  const rest = leading.reduce((sum, part) => sum + part.start + part.percent / 2, 0) / (leading.length || 1);

  const label = parts.map((part) => `${states[part.index].alert} ${part.percent}%`).join(', ');

  return (
    <svg viewBox="0 0 1000 520" className={className} fill="none" role="img" aria-label={label}>
      <path d="M36 500A464 464 0 0 1 964 500" stroke="var(--color-cyan)" strokeWidth="3.5" opacity="0.55" />
      <path d={ARC} stroke="var(--color-cyan-pale)" strokeWidth="76" opacity="0.6" />
      <mask id="meter-sweep" maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="520">
        <path className="meter-sweep" d={ARC} pathLength={100} stroke="#fff" strokeWidth="90" />
      </mask>
      <g mask="url(#meter-sweep)">
        {parts.map(
          (part) =>
            part.percent > 0 && (
              <path
                key={part.index}
                d={ARC}
                pathLength={100}
                stroke={part.color}
                strokeWidth="76"
                strokeDasharray={`${Math.max(0.6, part.percent - (part.start + part.percent < 100 ? 0.7 : 0))} 200`}
                strokeDashoffset={-part.start}
              />
            )
        )}
      </g>
      <Figure x="374" y="186" width="252" height="317" className="text-cyan" draw />
      {tally.total > 0 && (
        <g className="meter-bead" style={{ '--to': `${rest * 1.8}deg` } as React.CSSProperties}>
          <circle cx="36" cy="500" r="19" fill="var(--color-orange)" stroke="#fff" strokeWidth="7" />
        </g>
      )}
    </svg>
  );
}
