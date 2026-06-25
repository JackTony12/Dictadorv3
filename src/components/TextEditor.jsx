import React, { useState } from 'react';
import WordHighlighter from './WordHighlighter';
import { STATUS } from '../hooks/useDictation';
import './TextEditor.css';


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
            <button title='Borrar' className='delete_button' onClick={() => onTextChange('')}><svg  width="1em" height="1em" fill="currentColor" stroke="currentColor" strokeWidth="0" viewBox="0 0 448 512"><path stroke="none" d="M32 464a48 48 0 0 0 48 48h288a48 48 0 0 0 48-48V128H32zm272-256a16 16 0 0 1 32 0v224a16 16 0 0 1-32 0zm-96 0a16 16 0 0 1 32 0v224a16 16 0 0 1-32 0zm-96 0a16 16 0 0 1 32 0v224a16 16 0 0 1-32 0zM432 32H312l-9.4-18.7A24 24 0 0 0 281.1 0H166.8a23.72 23.72 0 0 0-21.4 13.3L136 32H16A16 16 0 0 0 0 48v32a16 16 0 0 0 16 16h416a16 16 0 0 0 16-16V48a16 16 0 0 0-16-16"/></svg>
            </button>
          </span>
        </div>
      </div>
    </div>
  );
}

export default React.memo(TextEditor);
