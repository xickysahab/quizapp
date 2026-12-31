import { memo } from 'react';
import Breath from './Breath';
import { Emblem } from './Emblem';

const CAPACITY = 1200;
const GOLDEN_ANGLE = 137.508;
const INNER = 46;
const OUTER = 98;

/**
 * One bead for each person in the hall, placed the way a sunflower places its seeds,
 * so the pattern is whole at 20 people and at 1000. A new bead arrives in orange.
 * shortcut: draws up to 1200 beads, after that only the number grows.
 */
const Beads = memo(({ count }: { count: number }) => (
  <svg viewBox="-100 -100 200 200" className="gather absolute inset-0 h-full w-full" aria-hidden="true">
    {Array.from({ length: Math.min(count, CAPACITY) }, (_, i) => {
      const radius = Math.sqrt(INNER ** 2 + (i / CAPACITY) * (OUTER ** 2 - INNER ** 2));
      const angle = (i * GOLDEN_ANGLE * Math.PI) / 180;
      return <circle key={i} cx={(radius * Math.cos(angle)).toFixed(2)} cy={(radius * Math.sin(angle)).toFixed(2)} r="1.35" />;
    })}
  </svg>
));

export default function Gathering({ count, size }: { count: number; size: string }) {
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="-100 -100 200 200" className="absolute inset-0 h-full w-full" fill="none" stroke="var(--color-cyan)" aria-hidden="true">
        {[INNER - 2, 64, 82, 99].map((r) => (
          <circle key={r} r={r} strokeWidth="0.35" opacity="0.4" />
        ))}
      </svg>
      <Beads count={count} />
      <Breath>
        <Emblem className="!w-[calc(var(--u)*14.5)]" />
      </Breath>
    </div>
  );
}
