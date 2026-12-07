import { useEffect, useState } from 'react';
import { Download, RefreshCw, CheckCircle, AlertCircle, Loader2, Rocket } from 'lucide-react';

const isDesktop = typeof window !== 'undefined' && window.electronAPI;

export default function UpdateChecker() {
  const [version, setVersion] = useState('');
  const [status, setStatus] = useState('idle'); // idle | checking | available | downloading | downloaded | uptodate | error
  const [info, setInfo] = useState(null);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isDesktop) return;

    window.electronAPI.getVersion().then(setVersion);

    window.electronAPI.onUpdateChecking(() => {
      setStatus('checking');
      setError('');
    });
    window.electronAPI.onUpdateAvailable((_, data) => {
      setStatus('available');
      setInfo(data);
    });
    window.electronAPI.onUpdateNotAvailable(() => {
      setStatus('uptodate');
    });
    window.electronAPI.onUpdateProgress((_, data) => {
      setStatus('downloading');
      setProgress(Math.round(data.percent));
    });
    window.electronAPI.onUpdateDownloaded((_, data) => {
      setStatus('downloaded');
      setInfo(data);
    });
    window.electronAPI.onUpdateError((_, data) => {
      setStatus('error');
      setError(data.message);
    });

    return () => {
      window.electronAPI.removeUpdateListeners();
    };
  }, []);

  if (!isDesktop) return null;

  const check = () => {
    setStatus('checking');
    setError('');
    window.electronAPI.checkForUpdates();
  };

  const download = () => {
    setStatus('downloading');
    window.electronAPI.downloadUpdate();
  };

  const install = () => {
    window.electronAPI.installUpdate();
  };

  return (
    <div className="px-4 py-3 border-t border-stone-100 bg-white/50">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-medium text-stone-500">App version</span>
        <span className="text-xs text-stone-700 font-semibold">{version || '...'}</span>
      </div>

      {status === 'idle' && (
        <button
          onClick={check}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-xl transition-colors"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Check for updates
        </button>
      )}

      {status === 'checking' && (
        <div className="flex items-center gap-2 text-xs text-stone-500">
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
          Checking for updates...
        </div>
      )}

      {status === 'available' && info && (
        <div className="space-y-2">
          <p className="text-xs text-stone-600">Update available: <strong>v{info.version}</strong></p>
          <button
            onClick={download}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-violet-600 hover:bg-violet-700 rounded-xl transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            Download update
          </button>
        </div>
      )}

      {status === 'downloading' && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-stone-600">
            <span>Downloading...</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 bg-stone-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-violet-500 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {status === 'downloaded' && (
        <div className="space-y-2">
          <p className="text-xs text-green-600 flex items-center gap-1">
            <CheckCircle className="w-3.5 h-3.5" />
            Update ready to install
          </p>
          <button
            onClick={install}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-green-600 hover:bg-green-700 rounded-xl transition-colors"
          >
            <Rocket className="w-3.5 h-3.5" />
            Install & restart
          </button>
        </div>
      )}

      {status === 'uptodate' && (
        <div className="flex items-center gap-1.5 text-xs text-stone-500">
          <CheckCircle className="w-3.5 h-3.5 text-green-500" />
          You have the latest version
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-2">
          <p className="text-xs text-rose-600 flex items-start gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
            <span className="break-words">{error || 'Update check failed'}</span>
          </p>
          <button
            onClick={check}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-xl transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Try again
          </button>
        </div>
      )}
    </div>
  );
}
