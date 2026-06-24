import React from 'react';
import './SettingsPanel.css';

const REPEAT_OPTIONS = [
  { value: '1', label: '1 vez' },
  { value: '2', label: '2 veces' },
  { value: '3', label: '3 veces' },
  { value: 'infinite', label: 'Infinito' },
];

const PAUSE_OPTIONS = [
  { value: '0', label: '0 segundos' },
  { value: '1', label: '1 segundo' },
  { value: '2', label: '2 segundos' },
  { value: '3', label: '3 segundos' },
  { value: '5', label: '5 segundos' },
  {value: '10', label: '10 segundos' },
];

const WORDS_PER_SENTENCE_OPTIONS = [5, 10, 15, 20, 30];

function SettingsPanel({ settings, onChange, onRateChange }) {
  const handleRepeatChange = (e) => {
    const raw = e.target.value;
    const repeatCount = raw === 'infinite' ? Infinity : Number(raw);
    onChange((prev) => ({ ...prev, repeatCount }));
  };

  const handlePauseChange = (e) => {
    onChange((prev) => ({ ...prev, pauseBetweenSentences: Number(e.target.value) }));
  };

  const handleWordsPerSentenceChange = (e) => {
    onChange((prev) => ({ ...prev, wordsPerSentence: Number(e.target.value) }));
  };

  const repeatValue = settings.repeatCount === Infinity ? 'infinite' : String(settings.repeatCount);

  return (
    <div className="settings-panel">
      <h3 className="settings-panel__title">Configuración</h3>

      <div className="settings-panel__group">
        <label className="settings-panel__label">
          Velocidad de lectura
          <span className="settings-panel__value">{settings.rate.toFixed(1)}x</span>
        </label>
        <input
          type="range"
          min="0.5"
          max="2"
          step="0.1"
          value={settings.rate}
          onChange={(e) => onRateChange(Number(e.target.value))}
          className="settings-panel__slider"
        />
      </div>

      <div className="settings-panel__group">
        <label className="settings-panel__label" htmlFor="repeat-select">
          Repetir cada oración
        </label>
        <select
          id="repeat-select"
          className="settings-panel__select"
          value={repeatValue}
          onChange={handleRepeatChange}
        >
          {REPEAT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="settings-panel__group">
        <label className="settings-panel__label" htmlFor="pause-select">
          Pausa después de cada oración
        </label>
        <select
          id="pause-select"
          className="settings-panel__select"
          value={String(settings.pauseBetweenSentences)}
          onChange={handlePauseChange}
        >
          {PAUSE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <div className="settings-panel__group">
        <label className="settings-panel__label" htmlFor="words-select">
          Palabras por oración
        </label>
        <select
          id="words-select"
          className="settings-panel__select"
          value={String(settings.wordsPerSentence)}
          onChange={handleWordsPerSentenceChange}
        >
          {WORDS_PER_SENTENCE_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export default React.memo(SettingsPanel);
