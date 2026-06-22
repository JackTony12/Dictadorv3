import React from 'react';
import { STATUS } from '../hooks/useDictation';
import './PlaybackControls.css';

function PlaybackControls({
  status,
  disabled,
  onStart,
  onPause,
  onResume,
  onStop,
  onRestart,
}) {
  const isIdleOrFinished = status === STATUS.IDLE || status === STATUS.FINISHED;
  const isReading = status === STATUS.READING;
  const isPaused = status === STATUS.PAUSED;

  return (
    <div className="playback-controls">
      <h3 className="playback-controls__title">Controles de Reproducción</h3>

      <div className="playback-controls__buttons">
        {isIdleOrFinished && (
          <button
            className="playback-controls__btn playback-controls__btn--primary"
            onClick={onStart}
            disabled={disabled}
          >
            ▶ Iniciar
          </button>
        )}

        {isReading && (
          <button className="playback-controls__btn" onClick={onPause}>
            ⏸ Pausa
          </button>
        )}

        {isPaused && (
          <button className="playback-controls__btn playback-controls__btn--primary" onClick={onResume}>
            ▶ Reanudar
          </button>
        )}

        <button
          className="playback-controls__btn"
          onClick={onRestart}
          disabled={disabled}
        >
          ↺ Reiniciar
        </button>

        <button
          className="playback-controls__btn playback-controls__btn--danger"
          onClick={onStop}
          disabled={isIdleOrFinished}
        >
          ■ Detener
        </button>
      </div>
    </div>
  );
}

export default React.memo(PlaybackControls);
