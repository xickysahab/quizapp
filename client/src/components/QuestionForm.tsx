import { useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import { messageOf } from '../services/api';
import { photoUrl } from '../lib/live';
import { LETTERS } from '../lib/resultConfig';
import type { Question, ResultState } from '../types';
import Modal from './Modal';

export interface QuestionInput {
  text: string;
  description: string;
  options: string[];
  timeLimit: number;
  /** Left out when the photo did not change, empty when it was removed. */
  imageBase64?: string;
}

interface QuestionFormProps {
  onClose: () => void;
  onSubmit: (data: QuestionInput) => Promise<void>;
  initial: Question | null;
  states: ResultState[];
}

const times = [
  [0, 'No timer'],
  [15, '15 s'],
  [30, '30 s'],
  [60, '1 min'],
  [120, '2 min'],
] as const;

/** Sharp enough for the big screen, light enough for a thousand phones at once. */
async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

export default function QuestionForm({ onClose, onSubmit, initial, states }: QuestionFormProps) {
  const [text, setText] = useState(initial?.text ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [options, setOptions] = useState(() => LETTERS.map((_, i) => initial?.options[i] ?? ''));
  const [timeLimit, setTimeLimit] = useState(initial ? (initial.timeLimit ?? 0) : 30);
  const [newPhoto, setNewPhoto] = useState<string>();
  const [saving, setSaving] = useState(false);
  const photo = newPhoto === undefined ? initial && photoUrl(initial) : newPhoto;

  const pickPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      setNewPhoto(await shrinkPhoto(file));
    } catch {
      toast.error('That file could not be read as a photo. Try a JPG or PNG.');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit({
        text: text.trim(),
        description: description.trim(),
        options: options.map((option) => option.trim()),
        timeLimit,
        ...(newPhoto !== undefined && { imageBase64: newPhoto }),
      });
      onClose();
    } catch (error) {
      toast.error(messageOf(error, 'The question was not saved. Please try again.'));
      setSaving(false);
    }
  };

  return (
    <Modal title={initial ? 'Edit question' : 'New question'} onClose={onClose} wide sticky>
      <form onSubmit={handleSubmit} className="grid gap-7">
        <label className="field">
          <span>Question</span>
          <textarea
            required
            rows={2}
            maxLength={300}
            className="input font-serif !text-xl font-medium"
            placeholder="In a meeting, your idea is ignored. What do you do?"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </label>

        <fieldset className="grid gap-3">
          <legend className="field-label mb-1.5">Answers</legend>
          <p className="text-soft">
            A letter means the same state in every question. The hall sees the states only at the end.
          </p>
          {options.map((option, i) => (
            <label key={i} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 sm:flex-nowrap">
              <span className="letter">{LETTERS[i]}</span>
              <input
                required
                maxLength={140}
                className="input min-w-0 flex-1"
                aria-label={`Answer ${LETTERS[i]}, counts as ${states[i]?.alert}`}
                value={option}
                onChange={(e) => setOptions(options.map((old, j) => (j === i ? e.target.value : old)))}
              />
              {states[i] && (
                <span className="ml-12 flex w-full items-center gap-2 text-sm font-semibold text-soft sm:ml-0 sm:w-36">
                  <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: states[i].themeColor }} />
                  {states[i].alert}
                </span>
              )}
            </label>
          ))}
        </fieldset>

        <fieldset>
          <legend className="field-label mb-2.5">Time to answer</legend>
          <div className="flex flex-wrap gap-2">
            {times.map(([value, label]) => (
              <label
                key={value}
                className="btn btn-quiet min-w-20 has-checked:border-cyan-deep has-checked:bg-cyan-pale has-focus-visible:outline-3 has-focus-visible:outline-orange"
              >
                <input
                  type="radio"
                  name="time"
                  className="sr-only"
                  checked={timeLimit === value}
                  onChange={() => setTimeLimit(value)}
                />
                {label}
              </label>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-6 sm:grid-cols-2">
          <div className="field content-start">
            <span className="field-label">Photo, if it helps</span>
            {photo ? (
              <div className="relative">
                <img src={photo} alt="Photo for this question" className="h-40 w-full rounded-2xl border border-line object-cover" />
                <button
                  type="button"
                  className="btn btn-danger btn-icon absolute right-2 top-2"
                  onClick={() => setNewPhoto('')}
                  aria-label="Remove the photo"
                >
                  <Trash2 />
                </button>
              </div>
            ) : (
              <label className="grid h-40 cursor-pointer place-content-center justify-items-center gap-2 rounded-2xl border-2 border-dashed border-[#bcd7d9] bg-mist font-semibold text-cyan-deep has-focus-visible:outline-3 has-focus-visible:outline-orange">
                <ImagePlus className="h-7 w-7" />
                Choose a photo
                <input type="file" accept="image/*" className="sr-only" onChange={pickPhoto} />
              </label>
            )}
          </div>
          <label className="field content-start">
            <span>Note behind the info button, if needed</span>
            <textarea
              className="input h-40 resize-none"
              maxLength={600}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className="btn btn-quiet">
            Cancel
          </button>
          <button type="submit" disabled={saving} className="btn btn-primary">
            {saving ? 'Saving' : 'Save question'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
