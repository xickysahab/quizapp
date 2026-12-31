import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Copy, Plus, Trash2, UserPlus } from 'lucide-react';
import toast from 'react-hot-toast';
import api, { messageOf } from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { EventCard } from '../types';
import ConfirmModal from '../components/ConfirmModal';
import CreateAdminModal from '../components/CreateAdminModal';
import Page from '../components/Page';

const count = (n: number, one: string, many: string) => `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`;

export default function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user?.role === 'ADMIN';
  const [events, setEvents] = useState<EventCard[] | null>(null);
  const [title, setTitle] = useState('');
  const [creating, setCreating] = useState(false);
  const [search, setSearch] = useState('');
  const [addingHost, setAddingHost] = useState(false);
  const [removing, setRemoving] = useState<EventCard | null>(null);

  const load = () =>
    api
      .get('/events')
      .then(({ data }) => setEvents(data.events))
      .catch((error) => {
        setEvents((now) => now ?? []);
        toast.error(messageOf(error, 'Your events did not load. Check your internet and reload.'));
      });

  useEffect(() => {
    void load();
  }, []);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      const { data } = await api.post('/events', { title: title.trim() });
      navigate(`/events/${data.event.id}`);
    } catch (error) {
      toast.error(messageOf(error, 'The event was not created. Please try again.'));
      setCreating(false);
    }
  };

  const handleDelete = async (event: EventCard) => {
    try {
      await api.delete(`/events/${event.id}`);
      toast.success(`${event.title} deleted`);
      void load();
    } catch (error) {
      toast.error(messageOf(error, 'The event was not deleted. Please try again.'));
    }
  };

  const copyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      toast.success(`${code} copied`);
    } catch {
      toast.error('Copy did not work here. Select the code by hand.');
    }
  };

  const needle = search.trim().toLowerCase();
  const shown = events?.filter((e) => `${e.title} ${e.roomCode}`.toLowerCase().includes(needle)) ?? [];
  const total = (key: 'questions' | 'participants') => events?.reduce((sum, e) => sum + e._count[key], 0) ?? 0;

  return (
    <Page>
      <div className="flex flex-wrap items-end justify-between gap-8">
        <div>
          <p className="eyebrow">Events</p>
          <h1 className="mt-3 text-4xl leading-tight sm:text-5xl">
            Namaste, <span className="accent">{user?.name || 'host'}</span>
          </h1>
        </div>
        <dl className="flex max-w-full gap-3 sm:gap-5">
          {(
            [
              ['Events', events?.length ?? 0],
              ['Questions', total('questions')],
              ['People', total('participants')],
            ] as const
          ).map(([label, value]) => (
            <div key={label} className="counter w-24 text-center sm:w-28">
              <dd className="font-serif text-2xl font-semibold leading-none tabular-nums sm:text-3xl">
                {value.toLocaleString('en-IN')}
              </dd>
              <dt className="mt-1.5 text-xs font-semibold text-soft sm:text-sm">{label}</dt>
            </div>
          ))}
        </dl>
      </div>

      <form onSubmit={handleCreate} className="card mt-10 flex flex-col gap-3 p-3 sm:flex-row sm:rounded-full">
        <label className="flex-1">
          <span className="sr-only">Name of the new event</span>
          <input
            className="input !border-transparent !bg-transparent sm:!rounded-full sm:pl-5 sm:text-lg"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Name a new event, such as Sahaj Summit Delhi"
            maxLength={80}
          />
        </label>
        <button type="submit" disabled={creating || !title.trim()} className="btn btn-primary min-h-13">
          <Plus /> {creating ? 'Creating' : 'Create event'}
        </button>
      </form>

      <div className="mt-14 flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-3xl">Your events</h2>
        <div className="flex flex-wrap gap-3">
          {events && events.length > 6 && (
            <label>
              <span className="sr-only">Search events</span>
              <input
                type="search"
                className="input !min-h-12 !w-60 !rounded-full"
                placeholder="Title or code"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          )}
          {isAdmin && (
            <button type="button" className="btn btn-quiet" onClick={() => setAddingHost(true)}>
              <UserPlus /> Add a host
            </button>
          )}
        </div>
      </div>

      {!events ? (
        <p className="py-16 text-center font-serif text-2xl italic text-cyan-deep">Opening your events</p>
      ) : shown.length === 0 ? (
        <div className="card mt-6 px-6 py-16 text-center">
          <h3 className="text-2xl">{needle ? 'Nothing matches that' : 'Your first event starts here'}</h3>
          <p className="mx-auto mt-2 max-w-sm text-soft">
            {needle
              ? 'Try another title or code.'
              : 'Name it above. You get a hall code at once and can add the questions next.'}
          </p>
        </div>
      ) : (
        <ul className="mt-6 grid gap-6 md:grid-cols-2">
          {shown.map((event) => (
            <li key={event.id} className="pass [--stub:8.5rem] sm:[--stub:10rem]">
              <div className="flex flex-col p-5 sm:p-6">
                {event.isLive && (
                  <p className="mb-2 flex items-center gap-2 font-semibold text-orange-deep">
                    <span className="h-2.5 w-2.5 rounded-full bg-orange" /> Live now
                  </p>
                )}
                <h3 className="text-2xl leading-tight">
                  <Link to={`/events/${event.id}`} className="line-clamp-2 break-words hover:text-cyan-deep">
                    {event.title}
                  </Link>
                </h3>
                <p className="mb-6 mt-2 text-soft">
                  {count(event._count.questions, 'question', 'questions')}, {count(event._count.participants, 'person', 'people')}
                </p>
                <div className="mt-auto flex flex-wrap items-center gap-2">
                  <Link to={`/events/${event.id}`} className="btn btn-quiet flex-1">
                    Open <ArrowRight />
                  </Link>
                  {isAdmin && (
                    <button
                      type="button"
                      className="btn btn-danger btn-icon"
                      onClick={() => setRemoving(event)}
                      aria-label={`Delete ${event.title}`}
                    >
                      <Trash2 />
                    </button>
                  )}
                </div>
              </div>
              <div className="grid place-content-center justify-items-center gap-3 p-3 text-center">
                <span className="text-sm font-semibold text-soft">Hall code</span>
                <strong className="text-xl tracking-[0.12em] sm:text-2xl">{event.roomCode}</strong>
                <button
                  type="button"
                  className="btn btn-quiet btn-icon"
                  onClick={() => copyCode(event.roomCode)}
                  aria-label={`Copy code ${event.roomCode}`}
                >
                  <Copy />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {addingHost && <CreateAdminModal onClose={() => setAddingHost(false)} />}
      <ConfirmModal
        isOpen={!!removing}
        title={`Delete ${removing?.title}?`}
        message="Its questions and everyone's answers go with it. This cannot be undone."
        confirmText="Delete event"
        onConfirm={() => removing && void handleDelete(removing)}
        onCancel={() => setRemoving(null)}
      />
    </Page>
  );
}
