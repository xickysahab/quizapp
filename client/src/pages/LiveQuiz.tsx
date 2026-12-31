import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Check, Info, Lock } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import api, { messageOf } from '../services/api';
import { socket, connectSocket } from '../socket/socket';
import { photoUrl, syncClock, useSecondsLeft } from '../lib/live';
import { LETTERS } from '../lib/resultConfig';
import { lineHeight } from '../lib/stage';
import type { LiveQuestion } from '../types';
import Backdrop from '../components/Backdrop';
import Breath from '../components/Breath';
import { Emblem } from '../components/Emblem';
import Modal from '../components/Modal';
import PersonalResult from '../components/PersonalResult';
import Timer from '../components/Timer';

interface Live {
  question: LiveQuestion;
  /** Without a start time the answers are locked. */
  startedAt: number | null;
  /** Height of the view when the question arrives. Read once, so that a browser bar
      sliding away cannot move the answers under a finger. */
  height: number;
}

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export default function LiveQuiz() {
  const navigate = useNavigate();
  // Back at the door, the code is already filled in and one tap is enough.
  const door = `/?code=${useParams().roomCode ?? ''}`;
  const [me] = useState(() => ({
    id: localStorage.getItem('participantId'),
    name: localStorage.getItem('participantName') ?? '',
    eventId: localStorage.getItem('eventId'),
    eventTitle: localStorage.getItem('eventTitle') ?? 'Sahajometer',
    token: localStorage.getItem('participantToken'),
  }));

  const [live, setLive] = useState<Live | null>(null);
  const [ended, setEnded] = useState(false);
  const [choice, setChoice] = useState<number | null>(null);
  const [saved, setSaved] = useState<number | null>(null);
  const [connected, setConnected] = useState(true);
  const [ready, setReady] = useState(false);
  const [showNote, setShowNote] = useState(false);

  // The newest tap that still has to reach the server, whether a send is running, the
  // question on the screen right now, and every answer the server has. Read by code
  // that outlives a render.
  const wanted = useRef<{ questionId: string; option: number } | null>(null);
  const sending = useRef(false);
  const current = useRef('');
  const answers = useRef(new Map<string, number>());
  const newest = useRef(0);

  const leave = useCallback(
    (message: string) => {
      toast.error(message);
      ['participantId', 'eventId', 'participantToken'].forEach((key) => localStorage.removeItem(key));
      navigate(door, { replace: true });
    },
    [navigate, door]
  );

  useEffect(() => {
    if (!me.id || !me.eventId) {
      navigate(door, { replace: true });
      return;
    }

    // Room membership is lost with every dropped connection, so this runs on each one.
    const join = () => {
      setConnected(true);
      socket
        .timeout(6000)
        .emit('participant:join', me.eventId, me.id, me.token ?? undefined, (error: Error | null, now?: number) => {
          // A phone can wake up on a line that is dead but still looks open.
          if (error) {
            if (socket.connected) socket.disconnect().connect();
            return;
          }
          if (now) syncClock(now);
          setReady(true);
        });
    };
    const onDisconnect = () => setConnected(false);
    // A phone that wakes up just as the host moves on can hear the old news last.
    const isOld = ({ version }: { version: number }) => {
      if (version < newest.current) return true;
      newest.current = version;
      return false;
    };
    const onQuestion = (data: {
      version: number;
      question: LiveQuestion;
      selectedOption?: number | null;
      startedAt: number | null;
      now: number;
    }) => {
      syncClock(data.now);
      if (isOld(data)) return;
      const { id } = data.question;
      // A question can be asked again. What this phone answered before still counts.
      const already = answers.current.get(id) ?? data.selectedOption ?? null;
      current.current = id;
      setSaved(already);
      // A tap that is still on its way stays on the screen.
      if (wanted.current?.questionId !== id) {
        wanted.current = null;
        setChoice(already);
      }
      setLive({ question: data.question, startedAt: data.startedAt, height: window.innerHeight });
      setEnded(false);
      setShowNote(false);
    };
    const onLocked = (data: { version: number }) => {
      if (!isOld(data)) setLive((now) => now && { ...now, startedAt: null });
    };
    const onEnded = (data: { version: number }) => {
      if (isOld(data)) return;
      setLive(null);
      setEnded(true);
    };
    const onRejected = ({ message }: { message?: string }) =>
      leave(message || 'This session is no longer valid. Please join again.');
    const onWake = () => {
      if (document.visibilityState !== 'visible') return;
      if (socket.connected) join();
      else socket.connect();
    };

    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    socket.on('participant:questionActive', onQuestion);
    socket.on('participant:questionLocked', onLocked);
    socket.on('participant:quizEnded', onEnded);
    socket.on('participant:rejected', onRejected);
    document.addEventListener('visibilitychange', onWake);
    connectSocket();
    if (socket.connected) join();

    return () => {
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
      socket.off('participant:questionActive', onQuestion);
      socket.off('participant:questionLocked', onLocked);
      socket.off('participant:quizEnded', onEnded);
      socket.off('participant:rejected', onRejected);
      document.removeEventListener('visibilitychange', onWake);
      socket.disconnect();
    };
  }, [me, navigate, door, leave]);

  // The host locks the answers, or the clock does.
  const locked = useSecondsLeft(live?.startedAt ?? null, live?.question.timeLimit ?? null) === 0 || !live?.startedAt;

  // Every new picture starts at its top. Someone who scrolled down to answer would
  // otherwise get the next question with its text out of sight.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [live?.question.id, locked, ended]);

  const send = async (questionId: string, option: number) => {
    for (let attempt = 1; ; attempt++) {
      try {
        await api.post('/participants/response', {
          participantId: me.id,
          questionId,
          selectedOption: option,
          joinToken: me.token ?? undefined,
        });
        return;
      } catch (error) {
        // Halls have patchy networks. Try twice more before bothering anyone.
        const refused = axios.isAxiosError(error) && error.response && error.response.status < 500;
        if (refused || attempt === 3) throw error;
        await pause(attempt * 700);
      }
    }
  };

  // Taps go out one at a time and only the newest one matters, so a quick A then B
  // can never arrive as B then A.
  const answer = async (option: number) => {
    if (!live || locked || option === choice) return;
    setChoice(option);
    wanted.current = { questionId: live.question.id, option };
    if (sending.current) return;

    sending.current = true;
    while (wanted.current) {
      const next: { questionId: string; option: number } = wanted.current;
      try {
        await send(next.questionId, next.option);
        answers.current.set(next.questionId, next.option);
        if (current.current === next.questionId) setSaved(next.option);
        if (wanted.current === next) wanted.current = null;
      } catch (error) {
        // A newer tap or a newer question has taken over, so this failure is history.
        if (wanted.current !== next) continue;
        wanted.current = null;
        if (axios.isAxiosError(error) && error.response?.status === 404) {
          leave('The host has started over. Please join again.');
        } else {
          setChoice(answers.current.get(next.questionId) ?? null);
          toast.error(messageOf(error, 'Not saved. Check your internet and tap again.'));
        }
      }
    }
    sending.current = false;
  };

  const question = live?.question;
  const photo = question && photoUrl(question);
  const roomy = !!live && live.height > 720;
  // A tap that was on its way when the answers were locked shows until the server says no.
  const mine = saved ?? choice;

  return (
    <div className="flex min-h-svh flex-col">
      <Backdrop />
      <header className="mx-auto grid h-20 w-full max-w-lg flat:h-16 flat:max-w-3xl grid-cols-[3.5rem_1fr_3.5rem] items-center gap-3 px-4 text-center">
        <Emblem className="w-12" />
        {question ? (
          <div className="font-semibold text-soft">
            Question {question.order} of {question.total}
            {question.total <= 12 && (
              <span className="mt-1.5 flex justify-center gap-1.5" aria-hidden="true">
                {Array.from({ length: question.total }, (_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full ${
                      i + 1 === question.order ? 'w-5 bg-orange' : i + 1 < question.order ? 'w-1.5 bg-cyan' : 'w-1.5 bg-[#c3dcde]'
                    }`}
                  />
                ))}
              </span>
            )}
          </div>
        ) : (
          <p className="line-clamp-2 font-semibold leading-snug text-soft">{me.eventTitle}</p>
        )}
        {question && live.startedAt && question.timeLimit && !locked && (
          <Timer key={live.startedAt} startedAt={live.startedAt} timeLimit={question.timeLimit} className="w-14 shadow-card" />
        )}
      </header>

      {!connected && (
        <p role="status" className="mx-auto mb-2 rounded-full bg-orange-pale px-4 py-2 font-medium text-orange-deep">
          Reconnecting to the hall
        </p>
      )}

      <main className="mx-auto flex w-full max-w-lg flat:max-w-3xl flex-1 flex-col justify-center px-4 pb-6">
        {ended && me.id ? (
          <PersonalResult name={me.name} participantId={me.id} joinToken={me.token} />
        ) : !question ? (
          <div className="rise pb-10 text-center" key={String(ready)}>
            <Breath words>
              <Emblem className="w-[clamp(7.5rem,24vh,11rem)]" />
            </Breath>
            <h1 className="mt-8 text-[2rem] leading-tight">
              You are in, <span className="accent">{me.name}</span>
            </h1>
            <p className="mx-auto mt-3 max-w-[19rem] text-lg text-soft">
              One of the lights on the big screen is you. Keep this page open, the question comes here by itself.
            </p>
            <p className="mt-4 font-semibold text-cyan-deep">Answer honestly. Nobody is keeping score.</p>
          </div>
        ) : locked ? (
          <div className="rise pb-10 text-center" key={`${question.id}-locked`}>
            {mine !== null ? (
              <>
                <Breath>
                  <span className="counter w-[clamp(6.5rem,18vh,9rem)] font-serif text-6xl font-semibold text-cyan-deep">{LETTERS[mine]}</span>
                </Breath>
                <p className="mt-16 text-lg text-soft">Your answer</p>
                <h1 className="mx-auto mt-1 max-w-xs text-2xl leading-snug">{question.options[mine]}</h1>
              </>
            ) : (
              <h1 className="text-3xl leading-tight">You did not answer this one</h1>
            )}
            <p className="mx-auto mt-8 flex w-fit items-center gap-3 rounded-full border border-line bg-white py-2 pl-2 pr-5 font-semibold shadow-card">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-orange-deep text-white">
                <Lock className="h-4 w-4" />
              </span>
              Answers are locked
            </p>
            <p className="mx-auto mt-5 max-w-[17rem] text-soft">
              {question.order === question.total
                ? 'Your own Sahajometer opens here next.'
                : 'The next question comes here by itself.'}
            </p>
          </div>
        ) : (
          <div className="rise flex flex-1 flex-col pt-3" key={question.id}>
            <div className="flow-root">
              {/* On a short screen the photo shrinks to a corner, so all four answers stay in view. */}
              {photo && !roomy && (
                <img
                  src={photo}
                  alt=""
                  className="float-right mb-1 ml-3 h-20 w-20 rounded-2xl border-2 border-white object-cover shadow-card"
                />
              )}
              <h1 className={question.text.length > 110 ? 'text-[1.375rem]' : 'text-[1.625rem]'} style={{ lineHeight: lineHeight(question.text, 1.22) }}>
                {question.text}
              </h1>
            </div>
            {question.description && (
              <button
                type="button"
                onClick={() => setShowNote(true)}
                className="-ml-1 mt-1 inline-flex min-h-11 w-fit items-center gap-2 px-1 font-semibold text-cyan-deep"
              >
                <Info className="h-5 w-5" /> More about this
              </button>
            )}
            {photo && roomy ? (
              <div className="relative mt-3 min-h-24 max-h-60 flex-1">
                <img
                  src={photo}
                  alt=""
                  decoding="async"
                  className="absolute inset-0 h-full w-full rounded-[1.25rem] border-4 border-white object-cover shadow-card"
                />
              </div>
            ) : (
              <span className="flex flex-1 items-center justify-end" aria-hidden="true">
                {live.height > 780 && (
                  <span className="ghost-number text-[8rem]">{String(question.order).padStart(2, '0')}</span>
                )}
              </span>
            )}

            <div className={`mt-4 grid flat:grid-cols-2 ${roomy ? 'gap-3' : 'gap-2.5'}`} role="radiogroup" aria-label={question.text}>
              {question.options.map((option, index) => {
                const chosen = choice === index;
                return (
                  <button
                    key={index}
                    type="button"
                    role="radio"
                    aria-checked={chosen}
                    onClick={() => answer(index)}
                    className={`flex ${roomy ? 'min-h-[4.25rem]' : 'min-h-14'} ${live.height < 600 ? 'py-1.5' : 'py-3'} items-center gap-3.5 rounded-[1.25rem] border-2 px-4 text-left text-[1.0625rem] font-medium leading-snug transition-[background-color,border-color,transform] active:scale-[0.98] ${
                      chosen ? 'border-cyan-deep bg-cyan-pale' : 'border-line bg-white'
                    }`}
                  >
                    <span className={`letter ${chosen ? '' : '!bg-mist !text-cyan-deep'}`}>{LETTERS[index]}</span>
                    <span className="min-w-0 flex-1 break-words">{option}</span>
                    {chosen && saved === index && <Check className="h-6 w-6 shrink-0 text-cyan-deep" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            <p className="mt-4 text-center text-soft" role="status">
              {choice === null
                ? 'Tap the one you would really do.'
                : saved === choice
                  ? 'Saved. You can still change it.'
                  : 'Saving'}
            </p>
          </div>
        )}
      </main>

      {showNote && question?.description && (
        <Modal title="More about this" onClose={() => setShowNote(false)}>
          <p className="whitespace-pre-wrap text-lg text-soft">{question.description}</p>
        </Modal>
      )}
    </div>
  );
}
