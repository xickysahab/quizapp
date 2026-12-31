import { useEffect, useState } from 'react';
import { API_URL } from '../services/api';
import type { Question } from '../types';

let clockOffset = 0;

/** Phones disagree about the time by seconds, so the server's clock is the one that counts. */
export const syncClock = (serverTime: number) => {
  clockOffset = serverTime - Date.now();
};
export const serverNow = () => Date.now() + clockOffset;

export function useSecondsLeft(startedAt: number | null, timeLimit: number | null): number | null {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!startedAt || !timeLimit) return;
    const timer = setInterval(() => tick((n) => n + 1), 250);
    return () => clearInterval(timer);
  }, [startedAt, timeLimit]);

  return startedAt && timeLimit
    ? Math.max(0, Math.ceil(timeLimit - (serverNow() - startedAt) / 1000))
    : null;
}

export const photoUrl = (question: Question) =>
  question.photo ? `${API_URL}/questions/${question.id}/photo?v=${question.photo}` : null;

/** Counts up from zero once, for the numbers on the big reveal. */
export function useCountUp(target: number, duration = 1400): number {
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setValue(target);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, (now - start) / duration);
      setValue(Math.round(target * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);
  return value;
}
