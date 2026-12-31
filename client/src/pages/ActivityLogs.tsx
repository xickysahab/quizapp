import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import toast from 'react-hot-toast';
import api, { messageOf } from '../services/api';
import Page from '../components/Page';

interface Log {
  id: string;
  action: string;
  details: { title?: string; text?: string } | null;
  createdAt: string;
  user: { name: string; email: string };
}

const words: Record<string, string> = {
  LOGIN: 'signed in',
  CREATE_EVENT: 'created the event',
  DELETE_EVENT: 'deleted the event',
  UPDATE_EVENT_CONFIG: 'changed the final result of',
  CLEAR_EVENT_DATA: 'cleared the people and answers of',
  ADD_QUESTION: 'added the question',
  UPDATE_QUESTION: 'edited the question',
  DELETE_QUESTION: 'deleted the question',
  ACTIVATE_HOST: 'activated the host',
  DEACTIVATE_HOST: 'deactivated the host',
};
const removes = (action: string) => /DELETE|CLEAR|DEACTIVATE/.test(action);

const day = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

export default function ActivityLogs() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState<Log[] | null>(null);
  const [search, setSearch] = useState('');

  useEffect(() => {
    api
      .get('/logs')
      .then(({ data }) => setLogs(data.logs))
      .catch((error) => {
        if (axios.isAxiosError(error) && error.response?.status === 403) navigate('/dashboard');
        else {
          setLogs([]);
          toast.error(messageOf(error, 'The activity did not load. Check your internet and reload.'));
        }
      });
  }, [navigate]);

  const needle = search.trim().toLowerCase();
  const shown = logs?.filter((log) =>
    `${log.user.name} ${words[log.action] ?? log.action} ${log.details?.title ?? ''} ${log.details?.text ?? ''}`
      .toLowerCase()
      .includes(needle)
  );
  const days = new Map<string, Log[]>();
  shown?.forEach((log) => {
    const key = day.format(new Date(log.createdAt));
    days.set(key, [...(days.get(key) ?? []), log]);
  });

  return (
    <Page className="!max-w-3xl">
      <p className="eyebrow">Activity</p>
      <h1 className="mt-3 text-4xl leading-tight sm:text-5xl">Who changed what</h1>
      <label className="mt-8 block">
        <span className="sr-only">Search the activity</span>
        <input
          type="search"
          className="input !rounded-full !px-6"
          placeholder="Name, event or question"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>

      {!shown ? (
        <p className="py-16 text-center font-serif text-2xl italic text-cyan-deep">Opening the activity</p>
      ) : shown.length === 0 ? (
        <p className="card mt-8 px-6 py-14 text-center text-lg text-soft">
          {needle ? 'Nothing matches that.' : 'Nothing has happened yet.'}
        </p>
      ) : (
        [...days].map(([label, entries]) => (
          <section key={label} className="mt-10">
            <h2 className="text-2xl">{label}</h2>
            <ol className="card mt-4 divide-y divide-line px-5 sm:px-7">
              {entries.map((log) => (
                <li key={log.id} className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 py-4 sm:grid-cols-[auto_1fr_auto]">
                  <span
                    className={`h-2.5 w-2.5 rounded-full ${removes(log.action) ? 'bg-danger' : 'bg-cyan'}`}
                    aria-hidden="true"
                  />
                  <p className="min-w-0 break-words">
                    <strong className="font-semibold">{log.user.name}</strong> {words[log.action] ?? log.action.toLowerCase().replaceAll('_', ' ')}{' '}
                    <span className="font-medium text-cyan-deep">{log.details?.title ?? log.details?.text}</span>
                  </p>
                  <time className="col-start-2 text-soft sm:col-start-3" dateTime={log.createdAt}>
                    {time.format(new Date(log.createdAt))}
                  </time>
                </li>
              ))}
            </ol>
          </section>
        ))
      )}
    </Page>
  );
}
