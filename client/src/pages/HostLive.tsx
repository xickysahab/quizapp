import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Info, Lock, Maximize, RotateCcw, X } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';
import api, { messageOf } from '../services/api';
import { ask, connectSocket, socket } from '../socket/socket';
import { photoUrl, syncClock, useSecondsLeft } from '../lib/live';
import { LETTERS, resolveConfig } from '../lib/resultConfig';
import { fitText, lineHeight, u } from '../lib/stage';
import type { Question, QuizEvent, Summary } from '../types';
import Backdrop from '../components/Backdrop';
import ConfirmModal from '../components/ConfirmModal';
import { Emblem } from '../components/Emblem';
import Gathering from '../components/Gathering';
import HallResult from '../components/HallResult';
import Modal from '../components/Modal';
import Timer from '../components/Timer';

/** What the server says is on. Without a start time the answers are locked. */
interface Stage {
  questionId: string | null;
  startedAt: number | null;
}

interface Counts {
  participantCount: number;
  responseCount: number;
}

const nothing: Stage = { questionId: null, startedAt: null };
const number = (n: number) => n.toLocaleString('en-IN');

export default function HostLive() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  // Kept in the address too, so reloading the last picture brings it back.
  const [showFinal, setShowFinal] = useState(() => new URLSearchParams(window.location.search).has('results'));

  const [event, setEvent] = useState<QuizEvent | null>(null);
  const [stage, setStage] = useState<Stage>(nothing);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [people, setPeople] = useState(0);
  const [answers, setAnswers] = useState(0);
  const [synced, setSynced] = useState(false);
  const [connected, setConnected] = useState(true);
  const [idle, setIdle] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const busy = useRef(false);

  const loadSummary = useCallback(
    () =>
      api
        .get<Summary>(`/analytics/events/${id}/summary`)
        .then(({ data }) => setSummary(data))
        .catch((error) => toast.error(messageOf(error, 'The final result did not load. Press R to try again.'))),
    [id]
  );

  useEffect(() => {
    api
      .get(`/events/${id}`)
      .then(({ data }) => setEvent(data.event))
      .catch(() => navigate('/dashboard'));
  }, [id, navigate]);

  useEffect(() => {
    if (showFinal) void loadSummary();
  }, [showFinal, loadSummary]);

  useEffect(() => {
    window.history.replaceState(window.history.state, '', window.location.pathname + (showFinal ? '?results' : ''));
  }, [showFinal]);

  // The stage only ever shows what the server announced. A second host screen, such as
  // the anchor's phone, follows along and can drive the show too.
  useEffect(() => {
    const join = () => {
      setConnected(true);
      socket.emit('host:join', id);
    };
    const onDisconnect = () => setConnected(false);
    const onCounts = (data: Counts) => {
      setPeople(data.participantCount);
      setAnswers(data.responseCount);
    };
    const onSync = (data: Stage & Counts & { now: number }) => {
      syncClock(data.now);
      onCounts(data);
      setStage({ questionId: data.questionId, startedAt: data.startedAt });
      setSynced(true);
    };
    const onStarted = (data: Stage & Counts & { now: number }) => {
      onSync(data);
      setShowNote(false);
      setSummary(null);
      setShowFinal(false);
    };
    const onLocked = (data: { questionId: string }) => setStage({ questionId: data.questionId, startedAt: null });
    const onEnded = () => {
      setStage(nothing);
      setShowFinal(true);
    };

    socket.on('connect', join);
    socket.on('disconnect', onDisconnect);
    socket.on('connect_error', onDisconnect);
    socket.on('host:sync', onSync);
    socket.on('host:questionStarted', onStarted);
    socket.on('host:locked', onLocked);
    socket.on('host:ended', onEnded);
    socket.on('host:counts', onCounts);
    connectSocket(localStorage.getItem('token'));
    if (socket.connected) join();

    return () => {
      socket.off('connect', join);
      socket.off('disconnect', onDisconnect);
      socket.off('connect_error', onDisconnect);
      socket.off('host:sync', onSync);
      socket.off('host:questionStarted', onStarted);
      socket.off('host:locked', onLocked);
      socket.off('host:ended', onEnded);
      socket.off('host:counts', onCounts);
      socket.disconnect();
    };
  }, [id]);

  // The laptop must not dim the wall while the hall fills up.
  useEffect(() => {
    let lock: WakeLockSentinel | undefined;
    const keepAwake = async () => {
      if (document.visibilityState === 'visible') {
        lock = await navigator.wakeLock?.request('screen').catch(() => undefined);
      }
    };
    void keepAwake();
    document.addEventListener('visibilitychange', keepAwake);
    return () => {
      document.removeEventListener('visibilitychange', keepAwake);
      void lock?.release();
    };
  }, []);

  // The controls fade away when the mouse rests, so the hall sees only the show.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const wake = () => {
      setIdle(false);
      clearTimeout(timer);
      timer = setTimeout(() => setIdle(true), 4000);
    };
    wake();
    window.addEventListener('pointermove', wake);
    window.addEventListener('pointerdown', wake);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('pointermove', wake);
      window.removeEventListener('pointerdown', wake);
    };
  }, []);

  const questions = event?.questions ?? [];
  const index = questions.findIndex((q) => q.id === stage.questionId);
  const question = questions[index] as Question | undefined;
  const next = questions[index + 1] as Question | undefined;
  const timeUp = useSecondsLeft(stage.startedAt, question?.timeLimit ?? null) === 0;
  const phase = question ? (stage.startedAt && !timeUp ? 'open' : 'locked') : showFinal ? 'final' : 'lobby';

  const run = async (action: string, ...args: unknown[]) => {
    if (busy.current) return;
    busy.current = true;
    const { ok } = await ask(action, id, ...args);
    if (!ok) {
      toast.error('The server did not answer. Press again.');
      // After a change of network the old line can look alive for most of a minute.
      if (socket.connected) socket.disconnect().connect();
    }
    // A clicker often sends two presses. The second must not skip what the first did.
    setTimeout(() => (busy.current = false), ok ? 900 : 0);
  };

  // The clock may lock the answers just as a finger comes down to do the same.
  useEffect(() => {
    if (!timeUp) return;
    busy.current = true;
    const timer = setTimeout(() => (busy.current = false), 900);
    return () => clearTimeout(timer);
  }, [timeUp]);

  const forward = () => {
    if (phase === 'final') return;
    if (phase === 'open') return void run('host:lockAnswers', question!.id);
    if (next) return void run('host:nextQuestion', next.id);
    if (phase === 'locked') return void run('host:endQuiz');
  };
  const back = () => {
    if (index > 0) void run('host:lockAnswers', questions[index - 1].id);
  };
  const fullscreen = () =>
    void (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen?.());

  // Presenter clickers send Page Down and Page Up, some send arrows.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]') || e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      const onButton = (e.target as HTMLElement).closest?.('button, a');
      if (['ArrowRight', 'PageDown'].includes(e.key) || (e.key === ' ' && !onButton)) forward();
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) back();
      else if (e.key.toLowerCase() === 'f') fullscreen();
      else if (e.key.toLowerCase() === 'r' && phase === 'final') void loadSummary();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (event && questions.length === 0) {
    return (
      <div className="grid min-h-screen place-content-center justify-items-center gap-6 p-6 text-center">
        <Backdrop />
        <Emblem className="w-28" />
        <h1 className="text-4xl">This event has no questions yet</h1>
        <Link to={`/events/${id}`} className="btn btn-primary">
          Add the first one
        </Link>
      </div>
    );
  }

  const photo = question && photoUrl(question);
  const joinUrl = `${window.location.origin}/?code=${event?.roomCode}`;
  // One size for all four answers, so none looks more important than another.
  const optionSize = Math.min(...(question?.options ?? ['']).map((option) => fitText(option, 35.5, 6.6, 2.8)));
  const forwardLabel =
    phase === 'lobby' ? 'Start' : phase === 'open' ? 'Lock answers' : next ? 'Next question' : "The hall's result";

  return (
    <div className={`stage ${idle ? 'cursor-none' : ''}`}>
      <Backdrop />

      <header className="relative flex shrink-0 items-center justify-between px-16 pt-6" style={{ height: u(8.4) }}>
        <div className="flex min-w-0 items-center gap-5">
          <Emblem className="!w-[calc(var(--u)*6)]" />
          <p className="min-w-0 leading-tight">
            <strong className="block font-serif font-semibold" style={{ fontSize: u(2) }}>Sahajometer</strong>
            <span className="block truncate font-medium text-soft" style={{ fontSize: u(1.4), maxWidth: u(34) }}>
              {event?.title}
            </span>
          </p>
        </div>

        {question && (
          <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded-full shadow-card" style={{ fontSize: u(2.7) }}>
            {phase === 'locked' ? (
              <span className="counter rise !w-[calc(var(--u)*8.6)] text-cyan-deep" role="img" aria-label="Answers are locked">
                <Lock strokeWidth={2.2} style={{ width: u(3.7), height: u(3.7) }} />
              </span>
            ) : stage.startedAt && question.timeLimit ? (
              <Timer
                key={stage.startedAt}
                startedAt={stage.startedAt}
                timeLimit={question.timeLimit}
                className="!w-[calc(var(--u)*8.6)]"
              />
            ) : null}
          </div>
        )}

        {question && (
          <p className="text-right font-medium leading-tight text-soft" style={{ fontSize: u(1.4) }}>
            Join at {window.location.host}
            <strong className="block font-bold tracking-[0.14em] text-ink" style={{ fontSize: u(2.3) }}>
              {event?.roomCode}
            </strong>
          </p>
        )}
        {phase === 'final' && (
          <p className="text-right font-medium text-soft" style={{ fontSize: u(1.4) }}>
            <span className="block font-script font-bold leading-none text-orange-deep" style={{ fontSize: u(4.4) }}>
              Sahaj Raho!
            </span>
            Follow @sahajspirit
          </p>
        )}
      </header>

      <main className="mx-auto flex min-h-0 w-full flex-1 flex-col px-16" style={{ maxWidth: u(112) }}>
        {!event || !synced ? null : phase === 'lobby' ? (
          <div className="flex flex-1 items-center justify-between gap-10">
            <div className="grid justify-items-center">
              <Gathering count={people} size={u(35.5)} />
              <p className="flex items-baseline gap-4 font-serif leading-none" style={{ fontSize: u(2.4) }}>
                <strong className="font-semibold tabular-nums text-cyan-deep" style={{ fontSize: u(4.4) }}>
                  {number(people)}
                </strong>
                {people === 1 ? 'person is here' : 'people are here'}
              </p>
            </div>
            <div className="grid justify-items-center text-center" style={{ width: u(44) }}>
              <h1 className="leading-none" style={{ fontSize: u(4) }}>
                Scan to <span className="accent swoosh inline-block">join</span>
              </h1>
              <div className="card mt-5 grid place-items-center" style={{ padding: u(2), borderRadius: u(2.4) }}>
                {/* Medium correction and no logo inside: fewer, larger squares scan from the last row. */}
                <QRCodeSVG value={joinUrl} level="M" fgColor="#14272B" style={{ width: u(20.5), height: u(20.5) }} />
              </div>
              <p className="mt-4 font-medium text-soft" style={{ fontSize: u(1.7) }}>
                or open <strong className="text-ink">{window.location.host}</strong> and type
              </p>
              <strong className="leading-none tracking-[0.18em]" style={{ fontSize: u(4.2), marginRight: '-0.18em', marginTop: u(0.7) }}>
                {event.roomCode}
              </strong>
            </div>
          </div>
        ) : phase === 'final' ? (
          <div className="flex flex-1 flex-col items-center">
            <h1 className="shrink-0 text-center leading-none" style={{ fontSize: u(3.6) }}>
              How <span className="accent">Sahaj</span> are we today?
            </h1>
            <div className="flex w-full min-h-0 flex-1 items-center">
              {summary && <HallResult config={resolveConfig(event.concludeConfig)} tally={summary.collective} people={summary.totalParticipants} />}
            </div>
          </div>
        ) : (
          question && (
            <div className="flex min-h-0 flex-1 flex-col" key={question.id}>
              <div className="relative flex min-h-0 flex-1 items-center gap-12">
                {!photo && (
                  <span className="ghost-number absolute right-0 top-1/2 -translate-y-1/2" style={{ fontSize: u(22) }} aria-hidden="true">
                    {String(index + 1).padStart(2, '0')}
                  </span>
                )}
                <div className="rise relative min-w-0 flex-1">
                  <p className="eyebrow">
                    Question {index + 1} of {questions.length}
                  </p>
                  <h1
                    className="mt-3"
                    style={{
                      fontSize: u(fitText(question.text, photo ? 54 : 84, 14.5, 5)),
                      lineHeight: lineHeight(question.text, 1.14),
                    }}
                  >
                    {question.text}
                  </h1>
                  {question.description && (
                    <button
                      type="button"
                      onClick={() => setShowNote(true)}
                      className="mt-3 inline-flex items-center gap-2 font-semibold text-cyan-deep"
                      style={{ fontSize: u(1.5) }}
                    >
                      <Info style={{ width: u(1.8), height: u(1.8) }} /> More about this
                    </button>
                  )}
                </div>
                {photo && (
                  <img
                    src={photo}
                    alt=""
                    className="rise shrink-0 border-white object-cover shadow-card"
                    style={{ width: u(33), height: u(18.5), borderRadius: u(2), borderWidth: u(0.5) }}
                  />
                )}
              </div>

              <ul className="grid shrink-0 grid-cols-2 gap-6">
                {question.options.map((option, i) => (
                  <li key={i} className="stage-option rise" style={{ animationDelay: `${150 + i * 90}ms` }}>
                    <span className="letter">{LETTERS[i]}</span>
                    <span
                      className="min-w-0 flex-1 font-medium"
                      style={{ fontSize: u(optionSize), lineHeight: lineHeight(option, 1.18) }}
                    >
                      {option}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )
        )}
      </main>

      <footer className="relative flex shrink-0 items-center px-16" style={{ height: u(phase === 'final' ? 2.6 : 6) }}>
        {/* No number here while people answer, or the hall starts to follow the hall. */}
        {phase !== 'final' && (
          <p className="font-medium text-soft" style={{ fontSize: u(1.7) }}>
            {phase === 'open' ? 'Answer on your phone' : phase === 'locked' ? 'Answers are locked' : 'Follow @sahajspirit'}
          </p>
        )}

        <div className={`dock absolute bottom-3 right-16 flex items-center gap-3 rounded-full bg-white p-2 shadow-card ${idle ? 'is-idle' : ''}`}>
          {!connected && <span className="px-4 font-semibold text-orange-deep">Reconnecting</span>}
          {/* So the host knows when to lock. It fades with the controls and goes with the lock. */}
          {phase === 'open' && connected && (
            <span className="pl-4 pr-2 font-medium tabular-nums text-soft">
              {number(answers)} of {number(people)} answered
            </span>
          )}
          <button type="button" className="btn btn-quiet btn-icon" onClick={() => (phase === 'lobby' || phase === 'final' ? navigate(`/events/${id}`) : setLeaving(true))} aria-label="Leave the big screen" title="Leave">
            <X />
          </button>
          <button type="button" className="btn btn-quiet btn-icon" onClick={fullscreen} aria-label="Full screen" title="Full screen (F)">
            <Maximize />
          </button>
          {phase === 'locked' && (
            <button type="button" className="btn btn-quiet btn-icon" onClick={() => void run('host:nextQuestion', question!.id)} aria-label="Open the answers again" title="Open the answers again">
              <RotateCcw />
            </button>
          )}
          {index > 0 && (
            <button type="button" className="btn btn-quiet btn-icon" onClick={back} aria-label="Previous question" title="Previous question (Page Up)">
              <ChevronLeft />
            </button>
          )}
          {phase !== 'final' && (
            <button type="button" className="btn btn-primary" onClick={forward} title="Page Down, right arrow or space">
              {forwardLabel} <ChevronRight />
            </button>
          )}
        </div>
      </footer>

      {showNote && question?.description && (
        <Modal title="More about this" onClose={() => setShowNote(false)} wide>
          <p className="whitespace-pre-wrap text-2xl leading-relaxed">{question.description}</p>
        </Modal>
      )}
      <ConfirmModal
        isOpen={leaving}
        title="End the quiz now?"
        message="Every phone moves on to its own result. Answers given so far are kept."
        confirmText="End the quiz"
        onConfirm={() => void run('host:endQuiz')}
        onCancel={() => setLeaving(false)}
      />
    </div>
  );
}
