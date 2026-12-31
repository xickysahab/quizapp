import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import axios from 'axios';
import toast from 'react-hot-toast';
import api, { messageOf } from '../services/api';
import ConfirmModal from '../components/ConfirmModal';
import CreateAdminModal from '../components/CreateAdminModal';
import Page from '../components/Page';

interface Host {
  id: string;
  name: string;
  email: string;
  active: boolean;
  createdAt: string;
  _count: { events: number };
}

const day = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });

/** Everyone the admin has added, and the switch that lets them in or keeps them out. */
export default function Hosts() {
  const navigate = useNavigate();
  const [hosts, setHosts] = useState<Host[] | null>(null);
  const [adding, setAdding] = useState(false);
  const [stopping, setStopping] = useState<Host | null>(null);

  const load = useCallback(
    () =>
      api
        .get('/auth/hosts')
        .then(({ data }) => setHosts(data.hosts))
        .catch((error) => {
          if (axios.isAxiosError(error) && error.response?.status === 403) navigate('/dashboard');
          else toast.error(messageOf(error, 'The hosts did not load. Check your internet and reload.'));
        }),
    [navigate]
  );

  useEffect(() => {
    void load();
  }, [load]);

  const setActive = async (host: Host, active: boolean) => {
    try {
      await api.put(`/auth/hosts/${host.id}`, { active });
      toast.success(`${host.name} is ${active ? 'active again' : 'deactivated'}`);
      await load();
    } catch (error) {
      toast.error(messageOf(error, 'Nothing was changed. Please try again.'));
    }
  };

  return (
    <Page className="!max-w-3xl">
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div>
          <p className="eyebrow">Hosts</p>
          <h1 className="mt-3 text-4xl leading-tight sm:text-5xl">Who can run a show</h1>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
          <UserPlus /> Add a host
        </button>
      </div>

      {!hosts ? (
        <p className="py-16 text-center font-serif text-2xl italic text-cyan-deep">Opening the hosts</p>
      ) : hosts.length === 0 ? (
        <p className="card mt-8 px-6 py-14 text-center text-lg text-soft">
          No hosts yet. A host you add creates events and sees only their own.
        </p>
      ) : (
        <ul className="card mt-8 divide-y divide-line px-5 sm:px-7">
          {hosts.map((host) => (
            <li key={host.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5">
              <div className="min-w-0 flex-1 basis-56">
                <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <strong className="min-w-0 break-words font-serif text-xl font-semibold">{host.name}</strong>
                  <span
                    className={`rounded-full px-3 py-0.5 text-sm font-semibold ${
                      host.active ? 'bg-cyan-pale text-cyan-deep' : 'bg-orange-pale text-orange-deep'
                    }`}
                  >
                    {host.active ? 'Active' : 'Inactive'}
                  </span>
                </p>
                <p className="mt-1 break-all">{host.email}</p>
                <p className="text-soft">
                  {host._count.events} {host._count.events === 1 ? 'event' : 'events'}, added {day.format(new Date(host.createdAt))}
                </p>
              </div>
              {host.active ? (
                <button type="button" className="btn btn-danger" onClick={() => setStopping(host)} aria-label={`Deactivate ${host.name}`}>
                  Deactivate
                </button>
              ) : (
                <button type="button" className="btn btn-quiet" onClick={() => void setActive(host, true)} aria-label={`Activate ${host.name}`}>
                  Activate
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {adding && (
        <CreateAdminModal
          onClose={() => {
            setAdding(false);
            void load();
          }}
        />
      )}
      <ConfirmModal
        isOpen={!!stopping}
        title={`Deactivate ${stopping?.name}?`}
        message="They are signed out and cannot sign in or run a show. Their events stay, and you can run them yourself. You can activate them again at any time."
        confirmText="Deactivate"
        onConfirm={() => stopping && void setActive(stopping, false)}
        onCancel={() => setStopping(null)}
      />
    </Page>
  );
}
