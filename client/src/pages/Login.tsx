import { useState } from 'react';
import type { FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import api, { messageOf } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { Emblem } from '../components/Emblem';
import Page from '../components/Page';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { login } = useAuth();

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const { data } = await api.post('/auth/login', { email: email.trim(), password });
      login(data.user, data.token);
      navigate('/dashboard');
    } catch (err) {
      setError(messageOf(err, 'Could not reach the server. Check your internet and try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Page className="grid flex-1 place-items-center">
      <div className="relative w-full max-w-md pt-20">
        <svg
          viewBox="0 0 400 400"
          className="absolute left-1/2 top-20 w-[42rem] max-w-none -translate-x-1/2 -translate-y-1/2"
          fill="none"
          stroke="var(--color-cyan)"
          aria-hidden="true"
        >
          {[62, 104, 150, 198].map((r, i) => (
            <circle key={r} cx="200" cy="200" r={r} strokeWidth="0.8" opacity={0.45 - i * 0.09} />
          ))}
        </svg>
        <Emblem className="absolute left-1/2 top-0 z-10 w-40 -translate-x-1/2" />
        <form onSubmit={handleLogin} className="card relative grid gap-5 px-6 pb-8 pt-28 sm:px-9">
          <div className="text-center">
            <h1 className="text-4xl">Welcome, host</h1>
            <p className="mt-2 text-soft">Sign in to prepare your event and run the big screen.</p>
          </div>

          <label className="field">
            <span>Email</span>
            <input
              type="email"
              required
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </label>
          <label className="field">
            <span>Password</span>
            <input
              type="password"
              required
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </label>

          {error && (
            <p role="alert" className="rounded-2xl bg-[#fdf0f0] px-4 py-3 font-medium text-danger">
              {error}
            </p>
          )}

          <button type="submit" disabled={loading} className="btn btn-primary min-h-14 text-lg">
            {loading ? 'Signing in' : 'Sign in'}
            <ArrowRight />
          </button>
        </form>
      </div>
    </Page>
  );
}
