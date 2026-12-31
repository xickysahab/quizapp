import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Clock, Download, Eraser, Gauge, Pencil, Play, Plus, SlidersHorizontal, Trash2 } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import toast from 'react-hot-toast';
import api, { messageOf } from '../services/api';
import { photoUrl } from '../lib/live';
import { LETTERS, resolveConfig } from '../lib/resultConfig';
import type { Question, QuizEvent, ResultConfig } from '../types';
import ConcludeSettingsModal from '../components/ConcludeSettingsModal';
import ConfirmModal from '../components/ConfirmModal';
import Page from '../components/Page';
import QuestionForm from '../components/QuestionForm';
import type { QuestionInput } from '../components/QuestionForm';

// Photos saved before the form shrank them can be megabytes, times every phone.
const HEAVY_PHOTO = 500_000;

export default function EventDetails() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [event, setEvent] = useState<QuizEvent | null>(null);
  const [editing, setEditing] = useState<Question | 'new' | null>(null);
  const [styling, setStyling] = useState(false);
  const [removing, setRemoving] = useState<Question | null>(null);
  const [clearing, setClearing] = useState(false);

  const load = useCallback(
    () =>
      api
        .get(`/events/${id}`)
        .then(({ data }) => setEvent(data.event))
        .catch(() => navigate('/dashboard')),
    [id, navigate]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const saveQuestion = async (input: QuestionInput) => {
    if (editing === 'new') await api.post('/questions', { ...input, eventId: id });
    else if (editing) await api.put(`/questions/${editing.id}`, input);
    await load();
  };

  const attempt = async (work: () => Promise<unknown>, done: string, failed: string) => {
    try {
      await work();
      toast.success(done);
      await load();
    } catch (error) {
      toast.error(messageOf(error, failed));
    }
  };

  const saveConfig = async (concludeConfig: ResultConfig) => {
    await attempt(
      () => api.put(`/events/${id}/config`, { concludeConfig }).then(() => setStyling(false)),
      'Final result saved',
      'The final result was not saved. Please try again.'
    );
  };

  const download = async () => {
    try {
      const { data } = await api.get(`/analytics/events/${id}/export`, { responseType: 'blob' });
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${event?.title.replace(/\s+/g, '_')}_Sahajometer.csv`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      toast.error('The report did not download. Please try again.');
    }
  };

  if (!event) {
    return (
      <Page>
        <p className="py-24 text-center font-serif text-2xl italic text-cyan-deep">Opening your event</p>
      </Page>
    );
  }

  const people = event._count.participants;
  const { options: states } = resolveConfig(event.concludeConfig);
  const joinUrl = `${window.location.origin}/?code=${event.roomCode}`;

  return (
    <Page>
      <Link to="/dashboard" className="-ml-2 inline-flex min-h-11 items-center gap-2 px-2 font-semibold text-cyan-deep">
        <ArrowLeft className="h-5 w-5" /> All events
      </Link>

      <section className="pass pass-tall mt-3 [--stub:15rem]">
        <div className="p-7 sm:p-10">
          <p className="eyebrow">Event</p>
          <h1 className="mt-3 break-words text-4xl leading-[1.1] sm:text-5xl">{event.title}</h1>
          <p className="mt-4 text-lg text-soft">
            {event.questions.length} {event.questions.length === 1 ? 'question' : 'questions'},{' '}
            {people.toLocaleString('en-IN')} {people === 1 ? 'person has' : 'people have'} joined
          </p>
          <Link
            to={`/host/live/${id}`}
            className={`btn btn-primary mt-8 min-h-14 sm:px-7 sm:text-lg ${event.questions.length ? '' : 'pointer-events-none opacity-50'}`}
            aria-disabled={!event.questions.length}
          >
            <Play /> Open the big screen
          </Link>
        </div>
        <div className="grid place-content-center justify-items-center gap-3 p-6 text-center">
          <QRCodeSVG value={joinUrl} level="M" fgColor="#14272B" bgColor="transparent" size={132} />
          <span className="text-sm font-semibold text-soft">Hall code</span>
          <strong className="-mt-2 text-3xl tracking-[0.14em]">{event.roomCode}</strong>
        </div>
      </section>

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="btn btn-quiet" onClick={() => navigate(`/host/live/${id}?results`)} disabled={!people}>
          <Gauge /> See the result
        </button>
        <button type="button" className="btn btn-quiet" onClick={() => setStyling(true)}>
          <SlidersHorizontal /> Final result design
        </button>
        <button type="button" className="btn btn-quiet" onClick={download} disabled={!people}>
          <Download /> Download report
        </button>
        <button type="button" className="btn btn-danger" onClick={() => setClearing(true)} disabled={!people}>
          <Eraser /> Clear people and answers
        </button>
      </div>
      {people > 0 && !event.isLive && (
        <p className="mt-3 text-soft">Rehearsed already? Clear people and answers before the real show starts.</p>
      )}

      <div className="mt-16 flex flex-wrap items-end justify-between gap-4">
        <h2 className="text-3xl sm:text-4xl">Questions</h2>
        <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
          <Plus /> Add a question
        </button>
      </div>

      {event.questions.length === 0 ? (
        <div className="card mt-6 px-6 py-16 text-center">
          <h3 className="text-2xl">What will you ask the hall?</h3>
          <p className="mx-auto mt-2 max-w-sm text-soft">
            Take a moment from daily life and write four honest ways to react to it.
          </p>
        </div>
      ) : (
        <ol className="mt-6 grid grid-cols-1 gap-5">
          {event.questions.map((question, i) => {
            const photo = photoUrl(question);
            return (
              <li key={question.id} className="card p-6 sm:p-8">
                <div className="flex items-start gap-5 sm:gap-7">
                  <span className="ghost-number mt-1 hidden w-20 shrink-0 text-7xl sm:block" aria-hidden="true">
                    {String(i + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-2 font-medium text-soft">
                      <Clock className="h-4 w-4" />
                      <span className="sm:hidden">Question {i + 1},</span>
                      {question.timeLimit ? `${question.timeLimit} seconds` : 'no timer'}
                    </p>
                    <h3 className="mt-2 max-w-2xl break-words text-2xl leading-snug">{question.text}</h3>
                  </div>
                  <div className="flex shrink-0 gap-2">
                    <button type="button" className="btn btn-quiet btn-icon" onClick={() => setEditing(question)} aria-label={`Edit question ${i + 1}`}>
                      <Pencil />
                    </button>
                    <button type="button" className="btn btn-danger btn-icon" onClick={() => setRemoving(question)} aria-label={`Delete question ${i + 1}`}>
                      <Trash2 />
                    </button>
                  </div>
                </div>
                <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:pl-[6.75rem]">
                  {photo && (
                    <img src={photo} alt="" loading="lazy" className="h-36 w-full shrink-0 rounded-2xl border border-line object-cover sm:w-52" />
                  )}
                  <ul className="grid min-w-0 flex-1 grid-cols-1 content-start gap-2.5 md:grid-cols-2">
                    {question.options.map((option, o) => (
                      <li key={o} className="flex items-center gap-3 rounded-2xl border border-line bg-white/90 px-3.5 py-2.5">
                        <span className="letter !h-8 !w-8 text-sm">{LETTERS[o]}</span>
                        <span className="min-w-0 flex-1 break-words leading-snug">{option}</span>
                        <span
                          className="h-3 w-3 shrink-0 rounded-full"
                          style={{ background: states[o]?.themeColor }}
                          title={states[o]?.alert}
                        />
                      </li>
                    ))}
                  </ul>
                </div>
                {(question.photo ?? 0) > HEAVY_PHOTO && (
                  <p className="mt-4 rounded-2xl bg-orange-pale px-4 py-3 font-medium text-orange-deep">
                    This photo is {((question.photo ?? 0) / 1e6).toFixed(1)} MB and slow for phones. Edit the question and
                    choose the photo again to make it light.
                  </p>
                )}
              </li>
            );
          })}
        </ol>
      )}

      {editing && (
        <QuestionForm
          initial={editing === 'new' ? null : editing}
          states={states}
          onClose={() => setEditing(null)}
          onSubmit={saveQuestion}
        />
      )}
      {styling && <ConcludeSettingsModal saved={event.concludeConfig} onClose={() => setStyling(false)} onSave={saveConfig} />}
      <ConfirmModal
        isOpen={!!removing}
        title="Delete this question?"
        message={`"${removing?.text}" and the answers to it will be gone. This cannot be undone.`}
        confirmText="Delete question"
        onConfirm={() =>
          void attempt(
            () => api.delete(`/questions/${removing?.id}`),
            'Question deleted',
            'The question was not deleted. Please try again.'
          )
        }
        onCancel={() => setRemoving(null)}
      />
      <ConfirmModal
        isOpen={clearing}
        title="Clear people and answers?"
        message={`${people.toLocaleString('en-IN')} ${people === 1 ? 'person and their' : 'people and their'} answers will be gone. The questions stay. This cannot be undone.`}
        confirmText="Clear all"
        onConfirm={() =>
          void attempt(
            () => api.delete(`/events/${id}/clear-data`),
            'Ready for a fresh show',
            'Nothing was cleared. Please try again.'
          )
        }
        onCancel={() => setClearing(false)}
      />
    </Page>
  );
}
