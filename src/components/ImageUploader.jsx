import React, { useState, useRef, useCallback } from 'react';
import { createWorker } from 'tesseract.js';
import './ImageUploader.css';

/**
 * ImageUploader
 * Permite subir una imagen (foto o captura de pantalla) con texto y extrae
 * ese texto usando Tesseract.js (OCR 100% en el navegador, sin backend).
 * Al terminar, entrega el texto limpio al padre mediante onTextExtracted.
 *
 * Props:
 *  - onTextExtracted(cleanText): callback llamado con el texto ya limpio.
 *  - disabled: deshabilita el botón (ej. mientras se está leyendo).
 */

// Une líneas cortadas por el OCR, quita guiones de fin de línea y colapsa
// espacios/saltos de línea excesivos, para que el texto quede listo para
// pegar en el editor sin necesidad de limpieza manual.
function cleanOcrText(rawText) {
  return rawText
    .replace(/-\n/g, '') // palabra-\ncortada -> palabracortada
    .replace(/\n+/g, ' ') // saltos de línea sueltos -> espacio (no eran párrafos reales)
    .replace(/[ \t]+/g, ' ')
    .trim();
}

export default function ImageUploader({ onTextExtracted, disabled }) {
  const [status, setStatus] = useState('idle'); // idle | processing | done | error
  const [progress, setProgress] = useState(0);
  const [errorMessage, setErrorMessage] = useState('');
  const [previewUrl, setPreviewUrl] = useState(null);
  const inputRef = useRef(null);

  const resetPreview = useCallback(() => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
  }, [previewUrl]);

  const processFile = useCallback(
    async (file) => {
      if (!file || !file.type.startsWith('image/')) {
        setStatus('error');
        setErrorMessage('El archivo debe ser una imagen (JPG, PNG, etc).');
        return;
      }

      resetPreview();
      setPreviewUrl(URL.createObjectURL(file));
      setStatus('processing');
      setProgress(0);
      setErrorMessage('');

      let worker = null;
      try {
        worker = await createWorker('spa', 1, {
          logger: (m) => {
            if (m.status === 'recognizing text') {
              setProgress(Math.round(m.progress * 100));
            }
          },
        });

        const { data } = await worker.recognize(file);
        const cleaned = cleanOcrText(data.text);

        if (!cleaned) {
          setStatus('error');
          setErrorMessage('No se detectó texto legible en la imagen.');
        } else {
          setStatus('done');
          onTextExtracted(cleaned);
        }
      } catch (err) {
        setStatus('error');
        setErrorMessage('Ocurrió un error al procesar la imagen. Intenta con otra.');
      } finally {
        if (worker) await worker.terminate();
      }
    },
    [onTextExtracted, resetPreview]
  );

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    if (disabled) return;
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleClickArea = () => {
    if (!disabled && status !== 'processing') inputRef.current?.click();
  };

  const handleReset = () => {
    resetPreview();
    setStatus('idle');
    setProgress(0);
    setErrorMessage('');
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="image-uploader">
      <h3 className="image-uploader__title">Subir imagen</h3>

      <div
        className={`image-uploader__dropzone ${disabled ? 'image-uploader__dropzone--disabled' : ''} ${
          status === 'processing' ? 'image-uploader__dropzone--processing' : ''
        }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        role="button"
        tabIndex={0}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="image-uploader__input"
          onChange={handleFileChange}
          disabled={disabled || status === 'processing'}
        />

        {previewUrl && (
          <img src={previewUrl} alt="Vista previa" className="image-uploader__preview" />
        )}

        {status === 'idle' && (
          <p className="image-uploader__hint">
            Arrastra una imagen o haz click para seleccionar una foto o captura de texto
          </p>
        )}

        {status === 'processing' && (
          <div className="image-uploader__progress">
            <div className="image-uploader__progress-bar">
              <div
                className="image-uploader__progress-fill"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="image-uploader__progress-label">Extrayendo texto… {progress}%</span>
          </div>
        )}

        {status === 'done' && (
          <p className="image-uploader__success">Texto extraído y agregado correctamente</p>
        )}

        {status === 'error' && (
          <p className="image-uploader__error">{errorMessage}</p>
        )}
      </div>

      {status !== 'idle' && status !== 'processing' && (
        <button type="button" className="image-uploader__reset-btn" onClick={handleReset}>
          Subir otra imagen
        </button>
      )}
    </div>
  );
}