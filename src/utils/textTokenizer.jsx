/**
 * textTokenizer.js
 *
 * Tokeniza el texto preservando formato original (saltos de línea, espacios
 * múltiples, puntuación) y provee utilidades para convertir signos de
 * puntuación en palabras pronunciables para el speech synthesis.
 *
 * Tipos de token:
 *  - 'word'    -> una palabra (letras/números/acentos, incluye apóstrofes y guiones internos)
 *  - 'punct'   -> uno o más signos de puntuación consecutivos (. , ; : ¿ ? ¡ ! ( ) " “ ” … etc.)
 *  - 'space'   -> espacios o tabs
 *  - 'newline' -> salto de línea (\n, \r\n, \r)
 */

const TOKEN_REGEX = /(\r\n|\r|\n)|([ \t]+)|([\p{L}\p{N}''-]+)|([^\s\p{L}\p{N}]+)/gu;

export function tokenize(text) {
  if (!text) return [];
  const tokens = [];
  let match;
  // Reset regex state (it's stateful because of the /g flag).
  TOKEN_REGEX.lastIndex = 0;
  while ((match = TOKEN_REGEX.exec(text)) !== null) {
    if (match[1] !== undefined) tokens.push({ type: 'newline', value: match[1] });
    else if (match[2] !== undefined) tokens.push({ type: 'space', value: match[2] });
    else if (match[3] !== undefined) tokens.push({ type: 'word', value: match[3] });
    else tokens.push({ type: 'punct', value: match[4] });
  }
  return tokens;
}

// Mapa de signo individual -> forma hablada. Las aperturas (¿ ¡) se dejan en
// silencio porque en español lo natural es pronunciar solo el signo de cierre.
const PUNCT_SPEECH_MAP = {
  ',': 'COMA',
  '.': 'PUNTO',
  ';': 'PUNTO Y COMA',
  ':': 'DOS PUNTOS',
  '?': 'SIGNO DE INTERROGACIÓN',
  '¿': '',
  '!': 'SIGNO DE EXCLAMACIÓN',
  '¡': '',
  '(': 'ABRE PARÉNTESIS',
  ')': 'CIERRA PARÉNTESIS',
  '[': 'ABRE CORCHETE',
  ']': 'CIERRA CORCHETE',
  '"': 'COMILLAS',
  '“': 'COMILLAS',
  '”': 'COMILLAS',
  '«': 'COMILLAS',
  '»': 'COMILLAS',
  '-': '',
  '–': '',
  '—': '',
  '…': 'PUNTOS SUSPENSIVOS',
};

/**
 * Convierte una "racha" de signos de puntuación consecutivos (ej: "?!", "...")
 * en su forma hablada, evitando repetir la misma palabra dos veces seguidas.
 */
export function spokenFormForPunctRun(run) {
  if (run === '...') return 'PUNTOS SUSPENSIVOS';
  const words = [];
  for (const ch of run) {
    const spoken = PUNCT_SPEECH_MAP[ch];
    if (spoken && words[words.length - 1] !== spoken) {
      words.push(spoken);
    }
  }
  return words.join(' ');
}

/**
 * normalizeForSpeech(text)
 * Convierte signos de puntuación en palabras pronunciables para que el
 * usuario pueda transcribir correctamente la puntuación al escuchar el
 * dictado. Pensada para texto plano simple; para sincronizar el resaltado
 * palabra-por-palabra durante la lectura, useDictation usa una versión
 * a nivel de token (buildSpeechFromTokens) que además devuelve un mapa de
 * posiciones.
 */
export function normalizeForSpeech(text) {
  const tokens = tokenize(text);
  const parts = [];
  for (const token of tokens) {
    if (token.type === 'word') {
      parts.push(token.value);
    } else if (token.type === 'punct') {
      const spoken = spokenFormForPunctRun(token.value);
      if (spoken) parts.push(spoken);
    }
  }
  return parts.join(' ').replace(/\s+/g, ' ').trim();
}

/**
 * Construye el texto que se enviará al SpeechSynthesisUtterance para un rango
 * de tokens [startIdx, endIdx] (ambos inclusive), junto con un mapa que indica
 * en qué posición de caracter (charStart) comienza cada palabra real, y a qué
 * índice global de palabra corresponde. Esto permite sincronizar con precisión
 * el evento `onboundary` del navegador con la palabra que se debe resaltar,
 * sin verse afectado por que los signos de puntuación se lean como una o
 * varias palabras adicionales.
 */
export function buildSpeechFromTokens(tokens, startIdx, endIdx, wordIndexByTokenIdx) {
  let speechText = '';
  const wordCharMap = []; // { charStart, wordIndex }

  for (let i = startIdx; i <= endIdx; i++) {
    const token = tokens[i];
    let piece = '';

    if (token.type === 'word') {
      piece = token.value;
    } else if (token.type === 'punct') {
      piece = spokenFormForPunctRun(token.value);
    }
    // space / newline tokens contribute no extra spoken text; separation
    // between pieces is added explicitly below.

    if (piece) {
      if (speechText.length > 0) speechText += ' ';
      const charStart = speechText.length;
      speechText += piece;

      if (token.type === 'word') {
        wordCharMap.push({ charStart, wordIndex: wordIndexByTokenIdx[i] });
      }
    }
  }

  return { speechText, wordCharMap };
}

/** Cuenta cuántos tokens de tipo 'word' hay en el texto. */
export function countWords(text) {
  const tokens = tokenize(text);
  let count = 0;
  for (const t of tokens) if (t.type === 'word') count++;
  return count;
}

/**
 * Recorta el texto para que contenga como máximo `maxWords` palabras,
 * preservando exactamente el formato original (espacios, saltos de línea,
 * puntuación) hasta el punto de corte.
 */
export function limitToWordCount(text, maxWords) {
  const tokens = tokenize(text);
  let wordCount = 0;
  let cutIndex = -1;

  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i].type === 'word') {
      wordCount++;
      if (wordCount === maxWords) {
        cutIndex = i + 1;
        break;
      }
    }
  }

  if (cutIndex === -1) return text; // El texto ya tiene <= maxWords palabras.
  return tokens
    .slice(0, cutIndex)
    .map((t) => t.value)
    .join('');
}
