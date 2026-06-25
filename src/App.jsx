import React, { useState, useEffect, useCallback, useMemo } from 'react';
import TextEditor from './components/TextEditor';
import PlaybackControls from './components/PlaybackControls';
import SettingsPanel from './components/SettingsPanel';
import ThemeToggle from './components/ThemeToggle';
import StatusDisplay from './components/StatusDisplay';
import useDictation from './hooks/useDictation';
import { countWords, limitToWordCount } from './utils/textTokenizer';
import ImageUploader from './components/ImageUploader';
import './App.css';

const MAX_WORDS = 1000;
const STORAGE_KEY = 'dictador-texto-app-state';

const DEFAULT_SETTINGS = {
  rate: 1,
  repeatCount: 1, // 1, 2, 3, o Infinity
  pauseBetweenSentences: 0, // segundos
  wordsPerSentence: 10,
};

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export default function App() {
  const initial = loadInitialState();

  const [text, setText] = useState(initial?.text || '');
  const [theme, setTheme] = useState(initial?.theme || 'light');
  const [settings, setSettings] = useState({
    ...DEFAULT_SETTINGS,
    ...(initial?.settings || {}),
    repeatCount:
      initial?.settings?.repeatCount === 'infinite'
        ? Infinity
        : initial?.settings?.repeatCount ?? DEFAULT_SETTINGS.repeatCount,
  });

  // Aplica el tema al elemento raíz para que las variables CSS cambien globalmente.
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Persiste texto, configuración y tema en localStorage.
  useEffect(() => {
    const toStore = {
      text,
      theme,
      settings: {
        ...settings,
        repeatCount: settings.repeatCount === Infinity ? 'infinite' : settings.repeatCount,
      },
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(toStore));
    } catch {
      // El almacenamiento puede estar lleno o no disponible; falla en silencio.
    }
  }, [text, theme, settings]);

  const dictation = useDictation(text, settings);

  // El conteo de palabras usa el tokenizer real, no un split() ingenuo, para
  // ser consistente con lo que realmente se resalta y se lee.
  const wordCount = useMemo(() => countWords(text), [text]);
  const overLimit = wordCount > MAX_WORDS;

  const handleTextChange = useCallback((newText) => {
    const count = countWords(newText);
    if (count > MAX_WORDS) {
      setText(limitToWordCount(newText, MAX_WORDS));
      return;
    }
    setText(newText);
  }, []);

  const handleRateChange = useCallback((rate) => {
    setSettings((prev) => ({ ...prev, rate }));
  }, []);

  // Aplica el cambio de velocidad en vivo si se está leyendo (manejado dentro
  // del hook para evitar bugs de desincronización).
  useEffect(() => {
    dictation.applyRateChangeIfReading();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings.rate]);

  return (
    <div className="app">
      <header className="app__header">
        <h1 className="app__title">Dictador de Texto</h1>
        <ThemeToggle theme={theme} onToggle={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))} />
      </header>

      <main className="app__main">
        <section className="app__editor-column">
          <TextEditor
            text={text}
            onTextChange={handleTextChange}
            wordCount={wordCount}
            maxWords={MAX_WORDS}
            overLimit={overLimit}
            tokens={dictation.tokens}
            currentWordIndex={dictation.currentWordIndex}
            onWordClick={dictation.selectStartWord}
            status={dictation.status}
          />
        </section>

        <aside className="app__sidebar">
          <StatusDisplay status={dictation.status} />

          <PlaybackControls
            status={dictation.status}
            disabled={!text.trim() || overLimit}
            onStart={dictation.start}
            onPause={dictation.pause}
            onResume={dictation.resume}
            onStop={dictation.stop}
            onRestart={dictation.restart}
          />

            <SettingsPanel settings={settings} onChange={setSettings} onRateChange={handleRateChange} />
            <ImageUploader
              disabled={dictation.status === 'reading'}
              onTextExtracted={(extractedText) => {
              const combined = text.trim()
                ? `${text.trim()}\n\n${extractedText}`
                : extractedText;
              handleTextChange(combined);
            }}
            />
        </aside>
      </main>
      <div><a style={{color:'gray'}} href="https://www.antonyleonel.com" target="_blank" rel="noopener noreferrer">AntonyLeonel.com</a></div>
    </div>
  );
}
