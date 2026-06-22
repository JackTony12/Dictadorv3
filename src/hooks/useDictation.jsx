import { useRef, useState, useCallback, useEffect, useMemo } from 'react';
import { tokenize, buildSpeechFromTokens } from '../utils/textTokenizer';

export const STATUS = {
  IDLE: 'idle',
  READING: 'reading',
  PAUSED: 'paused',
  FINISHED: 'finished',
};

// Binary search: returns the entry with the greatest charStart <= charIndex.
function findWordForCharIndex(wordCharMap, charIndex) {
  if (!wordCharMap.length) return null;
  let lo = 0;
  let hi = wordCharMap.length - 1;
  let result = wordCharMap[0];
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (wordCharMap[mid].charStart <= charIndex) {
      result = wordCharMap[mid];
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return result;
}

/**
 * Construye los bloques de lectura (grupos de N palabras según
 * "palabras por oración") empezando en `fromWordPos` (índice dentro de
 * `wordPositions`, no índice de token). Cada bloque guarda el rango de
 * tokens que abarca (incluyendo la puntuación/espacios pegados a esas
 * palabras) para poder reconstruir tanto el texto a hablar como el mapa
 * de sincronización de resaltado.
 */
function buildBlocks(tokens, wordPositions, wordsPerSentence, fromWordPos) {
  const blocks = [];
  const totalWords = wordPositions.length;
  for (let w = fromWordPos; w < totalWords; w += wordsPerSentence) {
    const endWordPosExclusive = Math.min(w + wordsPerSentence, totalWords);
    const tokenStart = wordPositions[w];
    const tokenEnd =
      endWordPosExclusive < totalWords
        ? wordPositions[endWordPosExclusive] - 1
        : tokens.length - 1;
    blocks.push({
      tokenStart,
      tokenEnd,
      startWordPos: w,
      endWordPos: endWordPosExclusive,
    });
  }
  return blocks;
}

/**
 * useDictation
 * Encapsula toda la lógica de SpeechSynthesis: tokenización del texto,
 * construcción de bloques de lectura, sincronización precisa del resaltado
 * mediante un mapa de posiciones de caracter (en vez de contar palabras del
 * string hablado, que se desincroniza apenas se insertan palabras extra como
 * "COMA" o "SIGNO DE INTERROGACIÓN"), manejo de pausa/resumen/detener/
 * reiniciar, repeticiones, pausas entre bloques, inicio manual desde una
 * palabra clickeada, y limpieza completa de speechSynthesis al desmontar.
 */
export default function useDictation(text, settings) {
  const [status, setStatus] = useState(STATUS.IDLE);
  const [currentWordIndex, setCurrentWordIndex] = useState(-1);

  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  // --- Estructuras derivadas del texto (recalculadas solo cuando cambia el texto) ---
  const tokens = useMemo(() => tokenize(text), [text]);

  const { wordPositions, wordIndexByTokenIdx } = useMemo(() => {
    const positions = [];
    const byTokenIdx = {};
    tokens.forEach((token, idx) => {
      if (token.type === 'word') {
        byTokenIdx[idx] = positions.length;
        positions.push(idx);
      }
    });
    return { wordPositions: positions, wordIndexByTokenIdx: byTokenIdx };
  }, [tokens]);

  // --- Refs mutables usados por el loop de lectura, para no tener que
  // recrear callbacks en cada render ni perder el estado al pausar/resumir ---
  const blocksRef = useRef([]);
  const blockIndexRef = useRef(0);
  const repeatCountRef = useRef(0);
  const isCancelledRef = useRef(false);
  const pauseTimeoutRef = useRef(null);
  const wordCharMapRef = useRef([]);
  const pendingStartWordRef = useRef(0);

  const clearPauseTimeout = () => {
    if (pauseTimeoutRef.current) {
      clearTimeout(pauseTimeoutRef.current);
      pauseTimeoutRef.current = null;
    }
  };

  // Cancela cualquier audio en curso de forma completa y segura. Se llama
  // siempre antes de empezar un nuevo bloque/lectura para evitar audios
  // simultáneos.
  const hardStop = useCallback(() => {
    isCancelledRef.current = true;
    clearPauseTimeout();
    if (typeof window !== 'undefined' && window.speechSynthesis) {
      window.speechSynthesis.cancel();
    }
  }, []);

  // Si el texto o la cantidad de palabras por oración cambian mientras se
  // está leyendo, detenemos para evitar desincronización de índices.
  useEffect(() => {
    hardStop();
    blocksRef.current = buildBlocks(tokens, wordPositions, settings.wordsPerSentence, 0);
    blockIndexRef.current = 0;
    pendingStartWordRef.current = 0;
    setStatus(STATUS.IDLE);
    setCurrentWordIndex(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokens, wordPositions, settings.wordsPerSentence]);

  const speakBlock = useCallback((block) => {
    return new Promise((resolve) => {
      if (!block) {
        resolve();
        return;
      }

      const { speechText, wordCharMap } = buildSpeechFromTokens(
        tokens,
        block.tokenStart,
        block.tokenEnd,
        wordIndexByTokenIdx
      );
      wordCharMapRef.current = wordCharMap;

      if (!speechText) {
        resolve();
        return;
      }

      const totalRepeats = settingsRef.current.repeatCount;
      repeatCountRef.current = 0;

      const speakOnce = () => {
        if (isCancelledRef.current) {
          resolve();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(speechText);
        utterance.rate = settingsRef.current.rate;
        utterance.lang = 'es-ES';

        utterance.onstart = () => {
          if (isCancelledRef.current) return;
          if (wordCharMap.length) {
            setCurrentWordIndex(wordCharMap[0].wordIndex);
          }
        };

        utterance.onboundary = (event) => {
          if (isCancelledRef.current) return;
          if (typeof event.charIndex !== 'number') return;
          const match = findWordForCharIndex(wordCharMap, event.charIndex);
          if (match) setCurrentWordIndex(match.wordIndex);
        };

        utterance.onend = () => {
          if (isCancelledRef.current) {
            resolve();
            return;
          }
          repeatCountRef.current += 1;
          const shouldRepeat =
            totalRepeats === Infinity
              ? true
              : repeatCountRef.current < totalRepeats;

          if (shouldRepeat) {
            pauseTimeoutRef.current = setTimeout(() => {
              if (!isCancelledRef.current) speakOnce();
            }, 150);
          } else {
            const pauseMs = settingsRef.current.pauseBetweenSentences * 1000;
            if (pauseMs > 0) {
              pauseTimeoutRef.current = setTimeout(resolve, pauseMs);
            } else {
              resolve();
            }
          }
        };

        utterance.onerror = () => {
          resolve();
        };

        // Garantiza que nunca haya dos utterances simultáneas.
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(utterance);
      };

      speakOnce();
    });
  }, [tokens, wordIndexByTokenIdx]);

  const runFromBlockIndex = useCallback(
    async (startBlockIndex) => {
      isCancelledRef.current = false;
      setStatus(STATUS.READING);

      const blocks = blocksRef.current;
      for (let i = startBlockIndex; i < blocks.length; i++) {
        if (isCancelledRef.current) return;
        blockIndexRef.current = i;
        await speakBlock(blocks[i]);
        if (isCancelledRef.current) return;
      }

      if (!isCancelledRef.current) {
        setStatus(STATUS.FINISHED);
        setCurrentWordIndex(-1);
      }
    },
    [speakBlock]
  );

  const start = useCallback(() => {
    if (!wordPositions.length) return;
    hardStop();
    isCancelledRef.current = false;
    blocksRef.current = buildBlocks(
      tokens,
      wordPositions,
      settingsRef.current.wordsPerSentence,
      pendingStartWordRef.current
    );
    blockIndexRef.current = 0;
    runFromBlockIndex(0);
  }, [tokens, wordPositions, hardStop, runFromBlockIndex]);

  const pause = useCallback(() => {
    if (status !== STATUS.READING) return;
    if (window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
      setStatus(STATUS.PAUSED);
    }
  }, [status]);

  const resume = useCallback(() => {
    if (status !== STATUS.PAUSED) return;
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setStatus(STATUS.READING);
    } else {
      // Algunos navegadores limpian el estado "paused" tras pausas largas;
      // en ese caso, relanzamos el bloque actual de forma segura.
      isCancelledRef.current = false;
      runFromBlockIndex(blockIndexRef.current);
    }
  }, [status, runFromBlockIndex]);

  const stop = useCallback(() => {
    hardStop();
    pendingStartWordRef.current = 0;
    setStatus(STATUS.IDLE);
    setCurrentWordIndex(-1);
  }, [hardStop]);

  const restart = useCallback(() => {
    hardStop();
    pendingStartWordRef.current = 0;
    setCurrentWordIndex(-1);
    setStatus(STATUS.IDLE);
    blocksRef.current = buildBlocks(tokens, wordPositions, settingsRef.current.wordsPerSentence, 0);
    blockIndexRef.current = 0;
    // Pequeño delay para garantizar que el motor de speech terminó de cancelar.
    setTimeout(() => {
      isCancelledRef.current = false;
      runFromBlockIndex(0);
    }, 50);
  }, [hardStop, tokens, wordPositions, runFromBlockIndex]);

  // Click manual sobre una palabra: cancela completamente el audio en curso y
  // reinicia el dictado EXACTAMENTE desde esa palabra (no desde el inicio del
  // bloque que la contiene), reconstruyendo los bloques a partir de ahí.
  const selectStartWord = useCallback(
    (globalWordIndex) => {
      if (globalWordIndex < 0 || globalWordIndex >= wordPositions.length) return;
      pendingStartWordRef.current = globalWordIndex;
      hardStop();
      setCurrentWordIndex(globalWordIndex);

      const wasActive = status === STATUS.READING || status === STATUS.PAUSED;
      blocksRef.current = buildBlocks(
        tokens,
        wordPositions,
        settingsRef.current.wordsPerSentence,
        globalWordIndex
      );
      blockIndexRef.current = 0;

      if (wasActive) {
        setTimeout(() => {
          isCancelledRef.current = false;
          runFromBlockIndex(0);
        }, 50);
      } else {
        setStatus(STATUS.IDLE);
      }
    },
    [status, tokens, wordPositions, hardStop, runFromBlockIndex]
  );

  // Si cambia la velocidad mientras se está leyendo, la Web Speech API no
  // puede aplicarla a una utterance en curso, así que reiniciamos el bloque
  // actual con la nueva velocidad para evitar bugs de desincronización.
  const applyRateChangeIfReading = useCallback(() => {
    if (status === STATUS.READING) {
      const resumeBlock = blockIndexRef.current;
      hardStop();
      setTimeout(() => {
        isCancelledRef.current = false;
        runFromBlockIndex(resumeBlock);
      }, 50);
    }
  }, [status, hardStop, runFromBlockIndex]);

  // Limpieza total al desmontar: cancela speech y timers pendientes.
  useEffect(() => {
    return () => {
      hardStop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    status,
    currentWordIndex,
    tokens,
    wordPositions,
    start,
    pause,
    resume,
    stop,
    restart,
    selectStartWord,
    applyRateChangeIfReading,
  };
}
