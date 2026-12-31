import { useState } from 'react';
import { serverNow, useSecondsLeft } from '../lib/live';

interface TimerProps {
  startedAt: number;
  timeLimit: number;
  className?: string;
}

/** A ring that drains, with the orange bead leading. Give it a key per start time. */
export default function Timer({ startedAt, timeLimit, className = '' }: TimerProps) {
  const left = useSecondsLeft(startedAt, timeLimit) ?? 0;
  const [style] = useState(() => ({
    animationDuration: `${timeLimit}s`,
    animationDelay: `${Math.min(0, startedAt - serverNow())}ms`,
  }));

  return (
    <div className={`relative grid aspect-square place-items-center rounded-full bg-white ${className}`} role="timer">
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full" fill="none" aria-hidden="true">
        <circle cx="50" cy="50" r="43" stroke="var(--color-orange-pale)" strokeWidth="6" />
        <g transform="rotate(-90 50 50)">
          <circle
            className="timer-line"
            style={style}
            cx="50"
            cy="50"
            r="43"
            pathLength={1}
            stroke="var(--color-orange)"
            strokeWidth="6"
          />
        </g>
        <g className="timer-bead" style={style}>
          <circle cx="50" cy="7" r="6" fill="var(--color-orange)" stroke="#fff" strokeWidth="2.5" />
        </g>
      </svg>
      <span className="font-serif text-[1.35em] font-semibold leading-none tabular-nums">{left}</span>
      <span className="sr-only">seconds left</span>
    </div>
  );
}
