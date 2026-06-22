import React, { useEffect, useRef, useMemo, useCallback } from 'react';
import './WordHighlighter.css';

// Memoizado: cada palabra solo se vuelve a renderizar si SU PROPIO estado
// (leída / actual) cambia, no cuando cambia el índice global completo. Esto
// es lo que mantiene fluido el resaltado incluso con textos largos.
const WordSpan = React.memo(function WordSpan({ value, wordIndex, state }) {
  let className = 'word-highlighter__word';
  if (state === 'read') className += ' word-highlighter__word--read';
  else if (state === 'current') className += ' word-highlighter__word--current';
  return (
    <span className={className} data-word-index={wordIndex} title="Click para empezar el dictado aquí">
      {value}
    </span>
  );
});

const PunctSpan = React.memo(function PunctSpan({ value }) {
  return <span className="word-highlighter__punct">{value}</span>;
});

/**
 * Renderiza el texto completo token por token (palabras clickeables,
 * puntuación visual, y espacios/saltos de línea preservados tal cual)
 * y hace scroll automático suave hacia la palabra que se está leyendo.
 */
function WordHighlighter({ tokens, currentWordIndex, onWordClick, isActive }) {
  const containerRef = useRef(null);
  const currentWordElRef = useRef(null);

  useEffect(() => {
    if (isActive && currentWordElRef.current) {
      currentWordElRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [currentWordIndex, isActive]);

  // Un único listener delegado en el contenedor: evita crear una función
  // onClick distinta por cada palabra en cada render (mejor rendimiento con
  // textos largos) y evita que el memo de WordSpan se invalide por props
  // de función con identidad nueva en cada render.
  const handleContainerClick = useCallback(
    (event) => {
      const target = event.target.closest('[data-word-index]');
      if (!target) return;
      const index = Number(target.getAttribute('data-word-index'));
      if (!Number.isNaN(index)) onWordClick(index);
    },
    [onWordClick]
  );

  // Solo recalculamos la lista de nodos cuando cambian los tokens o el
  // índice resaltado; el contenido de cada nodo es estable gracias al memo.
  const renderedTokens = useMemo(() => {
    let wordCounter = -1;
    return tokens.map((token, i) => {
      if (token.type === 'word') {
        wordCounter += 1;
        const idx = wordCounter;
        const state = idx < currentWordIndex ? 'read' : idx === currentWordIndex ? 'current' : 'pending';
        return <WordSpan key={i} value={token.value} wordIndex={idx} state={state} />;
      }
      if (token.type === 'punct') {
        return <PunctSpan key={i} value={token.value} />;
      }
      // space / newline: texto plano; con white-space: pre-wrap en CSS se
      // preserva exactamente el formato original (múltiples espacios, saltos
      // de línea y párrafos).
      return token.value;
    });
  }, [tokens, currentWordIndex]);

  return (
    <div className="word-highlighter" ref={containerRef} onClick={handleContainerClick}>
      {renderedTokens}
      {/* Ancla invisible para localizar el elemento de la palabra actual sin
          tener que pasar una ref a cada WordSpan memoizado. */}
      <CurrentWordAnchor currentWordIndex={currentWordIndex} anchorRef={currentWordElRef} containerRef={containerRef} />
    </div>
  );
}

// Busca en el DOM, tras cada render, el span correspondiente a la palabra
// actual y guarda la referencia para el auto-scroll, sin necesidad de pasar
// refs individuales a cada palabra memoizada.
function CurrentWordAnchor({ currentWordIndex, anchorRef, containerRef }) {
  useEffect(() => {
    if (currentWordIndex < 0 || !containerRef.current) {
      anchorRef.current = null;
      return;
    }
    anchorRef.current = containerRef.current.querySelector(
      `[data-word-index="${currentWordIndex}"]`
    );
  }, [currentWordIndex, anchorRef, containerRef]);
  return null;
}

export default React.memo(WordHighlighter);
