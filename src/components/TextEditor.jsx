import React, { useState } from 'react';
import WordHighlighter from './WordHighlighter';
import { STATUS } from '../hooks/useDictation';
import './TextEditor.css';

/**
 * Shows either a plain editable textarea (when idle, so the user can freely type/paste)
 * or the token-based highlighted view (while reading/paused/finished, so words are
 * clickable, punctuation is shown distinctly, and original formatting is preserved).
 */
function TextEditor({
  text,
  onTextChange,
  wordCount,
  maxWords,
  overLimit,
  tokens,
  currentWordIndex,
  onWordClick,
  status,
}) {
  const [isFocused, setIsFocused] = useState(false);
  const showHighlighter = status !== STATUS.IDLE && tokens.length > 0;

  return (
    <div className={`text-editor ${overLimit ? 'text-editor--warning' : ''}`}>
      <div className={`text-editor__card ${isFocused ? 'text-editor__card--focused' : ''}`}>
        {showHighlighter ? (
          <WordHighlighter
            tokens={tokens}
            currentWordIndex={currentWordIndex}
            onWordClick={onWordClick}
            isActive={status === STATUS.READING}
          />
        ) : (
          <textarea
            className="text-editor__textarea"
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            onFocus={() => setIsFocused(true)}
            onBlur={() => setIsFocused(false)}
            placeholder={`Escribe o pega aquí el texto que deseas dictar. Puedes ingresar hasta ${maxWords} palabras...`}
            spellCheck={true}
          />
        )}

        <div className="text-editor__footer">
          {overLimit && (
            <span className="text-editor__warning">
              Límite de {maxWords} palabras alcanzado
            </span>
          )}
          <span className="text-editor__counter">
            {wordCount} / {maxWords} palabras
          </span>
        </div>
      </div>
    </div>
  );
}

export default React.memo(TextEditor);
