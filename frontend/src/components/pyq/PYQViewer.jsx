import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Download,
  ZoomIn,
  ZoomOut,
  Loader2,
  FileText,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import Button from '../ui/Button.jsx';
import Badge from '../ui/Badge.jsx';
import pyqService from '../../services/pyqService.js';

const ZOOM_MIN = 50;
const ZOOM_MAX = 400;
const ZOOM_STEP = 25;

const formatFileSize = (bytes) => {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
};

const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
};

export default function PYQViewer({ paper, subjectName, initialTab = 'questions', onClose }) {
  const [tab, setTab] = useState(initialTab);
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState(100);
  const [content, setContent] = useState({ status: 'loading', url: null });
  const [downloading, setDownloading] = useState(false);
  const urlCache = useRef(new Map());

  const files = tab === 'solutions' ? paper.solutions : paper.files;
  const file = files[index];
  const hasBoth = paper.files.length > 0 && paper.solutions.length > 0;

  // Load the file being viewed (cached per file, so flipping back is instant)
  useEffect(() => {
    if (!file) return undefined;
    if (!file.viewId) {
      setContent({ status: 'unsupported', url: null });
      return undefined;
    }

    const cached = urlCache.current.get(file.viewId);
    if (cached) {
      setContent({ status: 'ready', url: cached });
      return undefined;
    }

    let cancelled = false;
    setContent({ status: 'loading', url: null });
    pyqService
      .getFileBlob(file.viewId)
      .then((res) => {
        const url = URL.createObjectURL(res.data);
        urlCache.current.set(file.viewId, url);
        if (!cancelled) setContent({ status: 'ready', url });
      })
      .catch(() => {
        if (!cancelled) setContent({ status: 'error', url: null });
      });

    return () => {
      cancelled = true;
    };
  }, [file]);

  // Free the in-memory copies when the viewer closes
  useEffect(() => {
    const cache = urlCache.current;
    return () => cache.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  // Stop the page behind the viewer from scrolling
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  // Keyboard: Esc closes, arrows flip pages, +/- zoom
  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose();
      else if (event.key === 'ArrowRight') setIndex((i) => Math.min(i + 1, files.length - 1));
      else if (event.key === 'ArrowLeft') setIndex((i) => Math.max(i - 1, 0));
      else if (event.key === '+' || event.key === '=') setZoom((z) => Math.min(z + ZOOM_STEP, ZOOM_MAX));
      else if (event.key === '-') setZoom((z) => Math.max(z - ZOOM_STEP, ZOOM_MIN));
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [files.length, onClose]);

  const switchTab = (next) => {
    setTab(next);
    setIndex(0);
    setZoom(100);
  };

  const goTo = (next) => {
    setIndex(next);
    setZoom(100);
  };

  const download = async (targets) => {
    setDownloading(true);
    try {
      for (const target of targets) {
        const res = await pyqService.getFileBlob(target.id, true);
        saveBlob(res.data, target.name);
        if (targets.length > 1) await new Promise((resolve) => setTimeout(resolve, 400));
      }
    } catch {
      setContent((current) => (current.status === 'ready' ? current : { status: 'error', url: null }));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[100] bg-stone-900/70 backdrop-blur-sm flex items-center justify-center p-2 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={`${paper.title} - ${subjectName}`}
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 16, scale: 0.98 }}
        className="w-full max-w-5xl h-[94vh] sm:h-[90vh] bg-white rounded-3xl shadow-2xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-4 sm:px-6 py-4 border-b border-stone-100">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-lg sm:text-xl font-display font-bold text-stone-800">{paper.title}</h2>
              {tab === 'solutions' && <Badge variant="teal">Solution</Badge>}
            </div>
            <p className="text-sm text-stone-500 truncate">{subjectName}</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-xl text-stone-500 hover:bg-stone-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs + toolbar */}
        <div className="px-4 sm:px-6 py-3 flex flex-wrap items-center gap-2 sm:gap-3 border-b border-stone-100 bg-stone-50/60">
          {hasBoth && (
            <div className="flex rounded-2xl bg-white border border-stone-200 p-1">
              {[
                ['questions', 'Question paper'],
                ['solutions', 'Solution'],
              ].map(([key, label]) => (
                <button
                  key={key}
                  onClick={() => switchTab(key)}
                  className={`px-3 py-1 text-sm rounded-xl font-medium transition-colors ${
                    tab === key ? 'bg-violet-500 text-white' : 'text-stone-600 hover:bg-violet-50'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}

          {files.length > 1 && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => goTo(Math.max(index - 1, 0))}
                disabled={index === 0}
                aria-label="Previous page"
                className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30"
              >
                <ChevronLeft className="w-5 h-5 text-stone-600" />
              </button>
              <span className="text-sm text-stone-600 tabular-nums min-w-[3.5rem] text-center">
                {index + 1} / {files.length}
              </span>
              <button
                onClick={() => goTo(Math.min(index + 1, files.length - 1))}
                disabled={index === files.length - 1}
                aria-label="Next page"
                className="p-1.5 rounded-lg hover:bg-white disabled:opacity-30"
              >
                <ChevronRight className="w-5 h-5 text-stone-600" />
              </button>
            </div>
          )}

          <div className="ml-auto flex items-center gap-2">
            {file?.viewKind === 'image' && (
              <div className="hidden sm:flex items-center gap-1">
                <button
                  onClick={() => setZoom((z) => Math.max(z - ZOOM_STEP, ZOOM_MIN))}
                  aria-label="Zoom out"
                  className="p-1.5 rounded-lg hover:bg-white"
                >
                  <ZoomOut className="w-5 h-5 text-stone-600" />
                </button>
                <button
                  onClick={() => setZoom(100)}
                  className="text-sm text-stone-600 tabular-nums min-w-[3rem] text-center hover:text-violet-600"
                  title="Reset zoom"
                >
                  {zoom}%
                </button>
                <button
                  onClick={() => setZoom((z) => Math.min(z + ZOOM_STEP, ZOOM_MAX))}
                  aria-label="Zoom in"
                  className="p-1.5 rounded-lg hover:bg-white"
                >
                  <ZoomIn className="w-5 h-5 text-stone-600" />
                </button>
              </div>
            )}
            {file?.viewKind === 'pdf' && content.status === 'ready' && (
              <a
                href={content.url}
                target="_blank"
                rel="noreferrer"
                className="hidden sm:inline-flex items-center justify-center gap-2 rounded-2xl font-medium px-3 py-1.5 text-sm bg-white text-stone-700 hover:bg-stone-50 border border-stone-200 shadow-sm transition-all"
              >
                <ExternalLink className="w-4 h-4" /> Open in new tab
              </a>
            )}
            {file && (
              <Button size="sm" variant="secondary" onClick={() => download([file])} disabled={downloading}>
                <Download className="w-4 h-4" /> Download
              </Button>
            )}
            {files.length > 1 && (
              <Button size="sm" variant="ghost" onClick={() => download(files)} disabled={downloading}>
                All ({files.length})
              </Button>
            )}
          </div>
        </div>

        {/* File strip for multi-page papers */}
        {files.length > 1 && (
          <div className="px-4 sm:px-6 pt-3 flex gap-2 overflow-x-auto">
            {files.map((item, i) => (
              <button
                key={item.id}
                onClick={() => goTo(i)}
                className={`shrink-0 px-3 py-1 rounded-full text-xs font-medium border transition-colors ${
                  i === index
                    ? 'bg-violet-100 text-violet-700 border-violet-200'
                    : 'bg-white text-stone-500 border-stone-200 hover:border-violet-200'
                }`}
              >
                {item.name}
              </button>
            ))}
          </div>
        )}

        {/* Content */}
        <div className="flex-1 min-h-0 p-3 sm:p-4">
          {!file && (
            <div className="h-full flex items-center justify-center text-stone-400">Nothing to show here.</div>
          )}

          {file && content.status === 'loading' && (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-stone-400">
              <Loader2 className="w-8 h-8 animate-spin text-violet-400" />
              <p className="text-sm">Loading {file.name}{file.size > 5 * 1024 * 1024 ? ` (${formatFileSize(file.size)})` : ''}...</p>
            </div>
          )}

          {file && content.status === 'error' && (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-center text-stone-500">
              <AlertCircle className="w-10 h-10 text-rose-400" />
              <p>This file could not be loaded.</p>
              <Button size="sm" variant="secondary" onClick={() => download([file])}>
                <Download className="w-4 h-4" /> Try downloading instead
              </Button>
            </div>
          )}

          {file && content.status === 'unsupported' && (
            <div className="h-full flex flex-col items-center justify-center gap-3 text-center text-stone-500 px-6">
              <FileText className="w-12 h-12 text-stone-300" />
              <p className="font-medium text-stone-700">{file.name}</p>
              <p className="text-sm">
                A preview isn&apos;t available for this file type ({file.ext.toUpperCase()}). Download it to open in
                Word.
              </p>
              <Button size="sm" onClick={() => download([file])} disabled={downloading}>
                <Download className="w-4 h-4" /> Download ({formatFileSize(file.size)})
              </Button>
            </div>
          )}

          {file && content.status === 'ready' && file.viewKind === 'pdf' && (
            <iframe title={file.name} src={content.url} className="w-full h-full rounded-2xl border border-stone-200 bg-stone-100" />
          )}

          {file && content.status === 'ready' && file.viewKind === 'image' && (
            <div className="h-full overflow-auto rounded-2xl bg-stone-100 p-2">
              <img
                src={content.url}
                alt={`${paper.title} - ${file.name}`}
                draggable={false}
                onDoubleClick={() => setZoom((z) => (z > 100 ? 100 : 200))}
                style={{ width: `${zoom}%`, maxWidth: 'none' }}
                className="mx-auto block h-auto rounded-lg bg-white shadow cursor-zoom-in"
              />
            </div>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}
