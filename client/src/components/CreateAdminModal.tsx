import { useState } from 'react';
import type { FormEvent } from 'react';
import toast from 'react-hot-toast';
import api, { messageOf } from '../services/api';
import Modal from './Modal';

/** Adds a host account. The server only lets an admin do this. */
export default function CreateAdminModal({ onClose }: { onClose: () => void }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/register', { ...form, email: form.email.trim() });
      toast.success(`${form.name} can now sign in as a host`);
      onClose();
    } catch (error) {
      toast.error(messageOf(error, 'The host was not added. Please try again.'));
    } finally {
      setLoading(false);
    }
  };

  const field = (key: keyof typeof form, label: string, type: string, autoComplete: string) => (
    <label className="field">
      <span>{label}</span>
      <input
        type={type}
        required
        className="input"
        value={form[key]}
        onChange={(e) => setForm({ ...form, [key]: e.target.value })}
        autoComplete={autoComplete}
      />
    </label>
  );

  return (
    <Modal title="Add a host" onClose={onClose} sticky>
      <form onSubmit={handleSubmit} className="grid gap-5">
        <p className="-mt-3 text-soft">A host can create events and run them, and sees only their own.</p>
        {field('name', 'Name', 'text', 'off')}
        {field('email', 'Email', 'email', 'off')}
        {field('password', 'Password', 'password', 'new-password')}
        <button type="submit" disabled={loading} className="btn btn-primary mt-2">
          {loading ? 'Adding' : 'Add host'}
        </button>
      </form>
    </Modal>
  );
}
