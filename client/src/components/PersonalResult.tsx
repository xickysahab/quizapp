import { useCallback, useEffect, useState } from 'react';
import api, { messageOf } from '../services/api';
import Meter from './Meter';
import { meterOrder, onColor, resolveConfig } from '../lib/resultConfig';
import type { PersonalResult as Result } from '../types';

interface Props {
  name: string;
  participantId: string;
  joinToken: string | null;
}

/** One person's own meter, on their own phone. The hall's split is never sent here. */
export default function PersonalResult({ name, participantId, joinToken }: Props) {
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const { data } = await api.post<Result>('/participants/result', { participantId, joinToken: joinToken ?? undefined });
      setResult(data);
    } catch (err) {
      setError(messageOf(err, 'Your result did not load. Check your internet and try again.'));
    }
  }, [participantId, joinToken]);

  useEffect(() => {
    // A thousand phones hear the end at the same moment. Spread their requests a little.
    const timer = setTimeout(load, Math.random() * 1000);
    return () => clearTimeout(timer);
  }, [load]);

  if (error) {
    return (
      <div className="grid justify-items-center gap-5 text-center">
        <p className="text-lg text-soft">{error}</p>
        <button type="button" className="btn btn-primary" onClick={load}>
          Show my result
        </button>
      </div>
    );
  }

  if (!result) {
    return <p className="text-center font-serif text-2xl italic text-cyan-deep">Opening your Sahajometer</p>;
  }

  if (result.total === 0) {
    return (
      <div className="grid gap-3 text-center">
        <h1 className="text-3xl leading-tight">No answers from you this time, {name}</h1>
        <p className="text-lg text-soft">The hall's result is on the big screen.</p>
      </div>
    );
  }

  const states = resolveConfig(result.concludeConfig).options;
  const leading = result.leaders.filter((index) => states[index]);

  return (
    <div className="rise text-center">
      <h1 className="text-[1.75rem] leading-tight">
        {name}, <span className="accent">your Sahajometer</span>
      </h1>

      <Meter states={states} tally={result} className="mx-auto mt-4 w-full max-w-sm" />

      <p className="mt-2 text-lg text-soft">
        You chose mostly{' '}
        <strong className="text-ink">{leading.map((index) => states[index].letter).join(' and ')}</strong>
      </p>
      <div className="mt-3 grid gap-5">
        {leading.map((index) => {
          const state = states[index];
          return (
            <div key={index}>
              <span
                className="inline-block rounded-full px-5 py-2 text-sm font-bold tracking-[0.12em]"
                style={{ background: state.themeColor, color: onColor(state.themeColor) }}
              >
                {state.alert}
              </span>
              <p className="mx-auto mt-3 max-w-[19rem] font-serif text-[1.4rem] font-medium leading-snug">{state.text}</p>
            </div>
          );
        })}
      </div>

      <ul className="card mt-6 grid gap-3 px-5 py-4 text-left">
        {meterOrder(states).map((index) => {
          const state = states[index];
          const percent = result.percentages[index] ?? 0;
          return (
            <li key={index} className="grid grid-cols-[1fr_auto] items-baseline gap-x-3 gap-y-1">
              <span className="text-sm font-semibold tracking-[0.06em] text-soft">
                <strong className="mr-1 inline-block w-5 text-base text-ink">{state.letter}</strong>
                {state.alert}
              </span>
              <strong className="text-lg leading-none tabular-nums">{percent}%</strong>
              <span className="col-span-2 h-2.5 overflow-hidden rounded-full bg-mist">
                <span className="block h-full rounded-full" style={{ width: `${percent}%`, background: state.themeColor }} />
              </span>
            </li>
          );
        })}
      </ul>

      <p className="mt-4 text-soft">
        You answered {result.total} of {result.questions} questions
      </p>
      <p className="mt-6 font-script text-5xl font-bold text-orange-deep">Sahaj Raho!</p>
      <a
        href="https://www.instagram.com/sahajspirit/"
        className="btn btn-quiet mt-5"
        target="_blank"
        rel="noreferrer"
      >
        Follow @sahajspirit
      </a>
    </div>
  );
}
