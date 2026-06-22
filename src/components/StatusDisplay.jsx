import React from 'react';
import { STATUS } from '../hooks/useDictation';
import './StatusDisplay.css';

const STATUS_CONFIG = {
  [STATUS.IDLE]: { label: 'Listo para dictar', className: 'status-display--idle' },
  [STATUS.READING]: { label: 'Leyendo…', className: 'status-display--reading' },
  [STATUS.PAUSED]: { label: 'Pausado', className: 'status-display--paused' },
  [STATUS.FINISHED]: { label: 'Finalizado', className: 'status-display--finished' },
};

function StatusDisplay({ status }) {
  const config = STATUS_CONFIG[status] || STATUS_CONFIG[STATUS.IDLE];

  return (
    <div className={`status-display ${config.className}`}>
      <span className="status-display__dot" />
      <span className="status-display__label">{config.label}</span>
    </div>
  );
}

export default React.memo(StatusDisplay);
