import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import api, { messageOf } from '../services/api';
import Backdrop from '../components/Backdrop';
import { Emblem } from '../components/Emblem';
import { useAuth } from '../context/AuthContext';
import { LETTERS } from '../lib/resultConfig';

/** The logo in the middle, the four answers in orbit around it. */
const Orbit = () => (
  <div className="relative mx-auto hidden aspect-square w-full max-w-[27rem] place-items-center lg:grid" aria-hidden="true">
    <svg viewBox="0 0 400 400" className="absolute inset-0 h-full w-full" fill="none" stroke="var(--color-cyan)">
      {[118, 158, 196].map((r, i) => (
        <circle key={r} cx="200" cy="200" r={r} strokeWidth="1.2" opacity={0.4 - i * 0.1} />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <path key={i} d="M200 82V42" strokeWidth="1.2" opacity="0.25" transform={`rotate(${i * 30} 200 200)`} />
      ))}
    </svg>
    <Emblem className="w-[52%]" />
    {LETTERS.map((letter, i) => {
      const angle = ((i * 90 - 128) * Math.PI) / 180;
      return (
        <span
          key={letter}
          className="counter absolute w-[17%] -translate-x-1/2 -translate-y-1/2 font-serif text-3xl font-semibold text-cyan-deep"
          style={{ left: `${50 + 41 * Math.cos(angle)}%`, top: `${50 + 41 * Math.sin(angle)}%` }}
        >
          {letter}
        </span>
      );
    })}
  </div>
);

/** The door to the hall. All of it fits one phone screen: nobody scrolls before joining. */
export default function Join() {
  const { isAuthenticated } = useAuth();
  const [params, setParams] = useSearchParams();
  const scanned = (params.get('code') ?? '').toUpperCase().slice(0, 6);
  const [roomCode, setRoomCode] = useState(scanned);
  const [name, setName] = useState(() => localStorage.getItem('participantName') ?? '');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleJoin = async (e: FormEvent) => {
    e.preventDefault();
    const code = roomCode.trim().toUpperCase();
    if (code.length < 6) return setError('The hall code has 6 characters.');
    if (name.trim().length < 2) return setError('Please type your name.');

    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/participants/join', {
        roomCode: code,
        name: name.trim(),
        joinToken: localStorage.getItem('participantToken') ?? undefined,
      });

      // The join token proves that this browser owns the participant row.
      localStorage.setItem('participantId', data.participant.id);
      localStorage.setItem('participantName', data.participant.name);
      localStorage.setItem('eventId', data.event.id);
      localStorage.setItem('eventTitle', data.event.title);
      if (data.participant.joinToken) localStorage.setItem('participantToken', data.participant.joinToken);

      navigate(`/live/${code}`);
    } catch (err) {
      setError(messageOf(err, 'Could not reach the hall. Check your internet and try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-svh flex-col">
      <Backdrop />
      <main className="mx-auto grid w-full max-w-5xl flex-1 items-center gap-16 px-4 pt-4 lg:grid-cols-2">
        <Orbit />

        <div className="mx-auto w-full max-w-sm text-center lg:mx-0 lg:max-w-md flat:flex flat:max-w-2xl flat:items-center flat:gap-10">
          <div className="flat:flex-1">
            <Emblem className="w-[clamp(3.5rem,28vh-4rem,9rem)] lg:hidden" />
            <h1 className="mt-3 text-[2.125rem] leading-none sm:text-5xl lg:text-6xl">Sahajometer</h1>
            <p className="accent swoosh mt-2 inline-block font-serif text-[1.375rem] leading-tight sm:text-3xl">
              How Sahaj are you?
            </p>
          </div>

          <form onSubmit={handleJoin} className="card mt-5 grid gap-3 p-4 sm:mt-8 sm:p-6 flat:my-0 flat:flex-1" noValidate>
            {scanned.length === 6 ? (
              <p className="flex items-center gap-2 pl-1 font-medium text-cyan-deep">
                <Check className="h-5 w-5" /> Hall
                <strong className="tracking-[0.14em] text-ink">{scanned}</strong>
                <button
                  type="button"
                  className="-my-1 ml-auto min-h-11 px-2 text-sm font-semibold underline underline-offset-4"
                  onClick={() => {
                    setParams({}, { replace: true });
                    setRoomCode('');
                  }}
                >
                  Change
                </button>
              </p>
            ) : (
              <input
                className="input text-center !text-2xl font-bold uppercase tracking-[0.25em] placeholder:text-lg placeholder:font-medium placeholder:normal-case placeholder:tracking-normal"
                aria-label="Hall code"
                placeholder="Hall code"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/\s/g, ''))}
                maxLength={6}
                autoCapitalize="characters"
                autoComplete="off"
                autoCorrect="off"
                spellCheck={false}
              />
            )}

            <input
              className="input text-center !text-lg"
              aria-label="Your name"
              placeholder="Your name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={25}
              autoComplete="given-name"
              enterKeyHint="go"
            />

            {error && (
              <p role="alert" className="rounded-2xl bg-[#fdf0f0] px-4 py-2.5 font-medium text-danger">
                {error}
              </p>
            )}

            <button type="submit" disabled={loading} className="btn btn-primary min-h-14 text-lg">
              {loading ? 'Joining the hall' : 'Enter the hall'}
              <ArrowRight />
            </button>
          </form>
        </div>
      </main>

      <Link
        to={isAuthenticated ? '/dashboard' : '/login'}
        className="mx-auto my-1 inline-flex min-h-11 items-center px-4 text-sm font-medium text-soft hover:text-cyan-deep"
      >
        {isAuthenticated ? 'Your events' : 'Host sign in'}
      </Link>
    </div>
  );
}
