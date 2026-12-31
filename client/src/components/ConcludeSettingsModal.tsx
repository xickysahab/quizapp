import { useState } from 'react';
import { BarChart3, Donut, Gauge } from 'lucide-react';
import { SAHAJOMETER_PRESET, resolveConfig } from '../lib/resultConfig';
import type { ChartType, ResultConfig, ResultState } from '../types';
import HallResult from './HallResult';
import Modal from './Modal';

interface Props {
  onClose: () => void;
  onSave: (config: ResultConfig) => Promise<void>;
  saved: unknown;
}

const charts: [ChartType, string, typeof Gauge][] = [
  ['CUSTOM_GRID', 'Meter', Gauge],
  ['PIE_CHART', 'Ring', Donut],
  ['BAR_CHART', 'Bars', BarChart3],
];

const sample = { total: 400, counts: [48, 152, 120, 80], percentages: [12, 38, 30, 20], leaders: [1] };

/** How the last picture of the show looks, with the real thing in miniature on top. */
export default function ConcludeSettingsModal({ onClose, onSave, saved }: Props) {
  const [config, setConfig] = useState(() => resolveConfig(saved));
  const [saving, setSaving] = useState(false);

  const change = (index: number, part: Partial<ResultState>) =>
    setConfig({ ...config, options: config.options.map((state, i) => (i === index ? { ...state, ...part } : state)) });

  return (
    <Modal title="The final result" onClose={onClose} wide sticky>
      <div className="grid gap-6">
        <div className="overflow-hidden rounded-2xl border border-line bg-mist [container-type:inline-size]">
          <div
            className="stage !h-auto justify-center"
            style={{ '--u': '1cqw', minHeight: 'calc(var(--u) * 46)', padding: 'calc(var(--u) * 2)' } as React.CSSProperties}
            aria-label="Preview with sample numbers"
          >
            <HallResult key={config.chartType} config={config} tally={sample} people={80} />
          </div>
        </div>

        <fieldset>
          <legend className="sr-only">Shape of the result</legend>
          <div className="flex flex-wrap items-center gap-2">
            {charts.map(([type, label, Icon]) => (
              <label
                key={type}
                className="btn btn-quiet has-checked:border-cyan-deep has-checked:bg-cyan-pale has-focus-visible:outline-3 has-focus-visible:outline-orange"
              >
                <input
                  type="radio"
                  name="chart"
                  className="sr-only"
                  checked={config.chartType === type}
                  onChange={() => setConfig({ ...config, chartType: type })}
                />
                <Icon /> {label}
              </label>
            ))}
            <button
              type="button"
              className="btn ml-auto text-cyan-deep underline underline-offset-4"
              onClick={() => setConfig({ ...config, options: SAHAJOMETER_PRESET.options })}
            >
              Use the Sahajometer states
            </button>
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          {config.options.map((state, i) => (
            <fieldset key={i} className="grid gap-3 rounded-2xl border border-line p-4">
              <legend className="sr-only">State {state.letter}</legend>
              <div className="flex items-center gap-3">
                <span className="letter">{state.letter}</span>
                <input
                  className="input min-w-0 flex-1 font-bold tracking-wide"
                  aria-label={`Name of state ${state.letter}`}
                  value={state.alert}
                  maxLength={24}
                  onChange={(e) => change(i, { alert: e.target.value })}
                />
                <input
                  type="color"
                  className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border border-line bg-white p-1"
                  aria-label={`Colour of state ${state.letter}`}
                  value={state.themeColor}
                  onChange={(e) => change(i, { themeColor: e.target.value })}
                />
              </div>
              <textarea
                className="input resize-none"
                rows={2}
                aria-label={`Meaning of state ${state.letter}`}
                value={state.text}
                maxLength={120}
                onChange={(e) => change(i, { text: e.target.value })}
              />
            </fieldset>
          ))}
        </div>

        <div className="flex flex-wrap justify-end gap-3">
          <button type="button" onClick={onClose} className="btn btn-quiet">
            Cancel
          </button>
          <button
            type="button"
            disabled={saving}
            className="btn btn-primary"
            onClick={() => {
              setSaving(true);
              void onSave(config).finally(() => setSaving(false));
            }}
          >
            {saving ? 'Saving' : 'Save'}
          </button>
        </div>
      </div>
    </Modal>
  );
}
