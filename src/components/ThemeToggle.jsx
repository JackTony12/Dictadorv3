import React from 'react';
import './ThemeToggle.css';

function ThemeToggle({ theme, onToggle }) {
  const isDark = theme === 'dark';
  return (
    <button
      className="theme-toggle"
      onClick={onToggle}
      aria-label="Cambiar tema"
      title={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
    >
      <span className="theme-toggle__icon">{isDark ? '☀️' : '🌙'}</span>
      <span className="theme-toggle__text">{isDark ? 'Claro' : 'Oscuro'}</span>
    </button>
  );
}

export default React.memo(ThemeToggle);
