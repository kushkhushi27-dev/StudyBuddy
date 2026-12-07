import { useEffect, useRef, useState, useCallback } from 'react';
import { motion } from 'framer-motion';
import * as faceapi from 'face-api.js';
import { Camera, CameraOff, AlertTriangle } from 'lucide-react';
import Button from '../ui/Button.jsx';

const MODEL_URL = 'https://cdn.jsdelivr.net/gh/justadudewhohacks/face-api.js@master/weights';
const EAR_THRESHOLD = 0.15;
const DROWSY_FRAMES_THRESHOLD = 5;
const NO_FACE_FRAMES_THRESHOLD = 8;
const DETECT_INTERVAL_MS = 100;
const ALERT_COOLDOWN_MS = 2000;

const notifyUser = (title, body) => {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: '/icon-192.png' });
    } catch (error) {
      console.error('Notification failed', error);
    }
  }
};

const requestNotificationPermission = async () => {
  if (!('Notification' in window)) return;
  try {
    if (Notification.permission === 'default') {
      await Notification.requestPermission();
    }
  } catch (error) {
    console.error('Notification permission request failed', error);
  }
};

let sharedAudioContext = null;

// Initialize (but not necessarily start) the audio context on first user interaction.
const initAudioContext = () => {
  if (!sharedAudioContext) {
    sharedAudioContext = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (sharedAudioContext.state === 'suspended') {
    sharedAudioContext.resume().catch(() => {});
  }
};

const playAlertSound = () => {
  try {
    initAudioContext();
    if (!sharedAudioContext) return;

    const ctx = sharedAudioContext;
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.9, now);
    master.connect(ctx.destination);

    // Three rising beeps for a clear, impossible-to-miss alert.
    [0, 0.18, 0.36].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const freq = 600 + i * 250;
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + offset);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.8, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.35);
      osc.connect(gain);
      gain.connect(master);
      osc.start(now + offset);
      osc.stop(now + offset + 0.4);
    });

    console.log('Focus Guard: alert sound played');
  } catch (error) {
    console.error('Alert sound failed', error);
  }
};

const calculateEAR = (eye) => {
  const dist = (p1, p2) => Math.hypot(p1.x - p2.x, p1.y - p2.y);
  const vertical1 = dist(eye[1], eye[5]);
  const vertical2 = dist(eye[2], eye[4]);
  const horizontal = dist(eye[0], eye[3]);
  return (vertical1 + vertical2) / (2 * horizontal);
};

const getCameraErrorMessage = (error) => {
  const name = error?.name || 'UnknownError';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Camera permission was denied. Please allow camera access in your browser or system settings.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No camera found. Make sure your webcam is connected and not in use by another app.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your camera is already in use. Close any other app, browser tab, or video call using the webcam, then toggle Focus Guard off and on again.';
    case 'OverconstrainedError':
      return 'The requested camera resolution is not supported. Falling back to default settings.';
    case 'AbortError':
      return 'Camera request was cancelled. Please try again.';
    default:
      return `Camera error: ${error?.message || name}. Check permissions and try again.`;
  }
};

export default function FocusGuard({ isRunning, onDrowsy }) {
  const [enabled, setEnabled] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState('off');
  const [alertShown, setAlertShown] = useState(false);
  const [debug, setDebug] = useState({ ear: 0, drowsy: 0, noFace: 0 });
  const [errorMessage, setErrorMessage] = useState('');

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const canvasRef = useRef(null);
  const intervalRef = useRef(null);
  const isDetectingRef = useRef(false);
  const drowsyFrameCount = useRef(0);
  const noFaceFrameCount = useRef(0);
  const lastAlertTime = useRef(0);
  const wakeLockRef = useRef(null);
  const modelsLoadedRef = useRef(false);
  const detectRef = useRef(null);

  const stopCamera = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
    setStatus('off');
    setAlertShown(false);
    setErrorMessage('');
    setDebug({ ear: 0, drowsy: 0, noFace: 0 });
  }, []);

  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const requestCamera = useCallback(async (constraints, attempt = 1) => {
    try {
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (error) {
      // If the camera is busy, release everything and retry once after a short wait.
      if ((error.name === 'NotReadableError' || error.name === 'TrackStartError') && attempt <= 1) {
        console.warn('Camera busy, releasing and retrying...', error);
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((track) => track.stop());
          streamRef.current = null;
        }
        if (videoRef.current) {
          videoRef.current.srcObject = null;
        }
        await sleep(800);
        return requestCamera({ video: true, audio: false }, attempt + 1);
      }

      // If any specific constraints fail, fall back to the simplest possible request.
      const hasCustomConstraints =
        typeof constraints.video === 'object' &&
        (constraints.video.width || constraints.video.height || constraints.video.facingMode);
      if (hasCustomConstraints) {
        console.warn('Camera constraints failed, falling back to default video', error);
        return navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
      throw error;
    }
  }, []);

  const startCamera = useCallback(async () => {
    try {
      if (streamRef.current) return;
      setLoading(true);
      setErrorMessage('');

      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('Camera access is not supported in this environment.');
      }

      // Pre-warm camera permission query when available.
      try {
        if (navigator.permissions?.query) {
          const result = await navigator.permissions.query({ name: 'camera' });
          if (result.state === 'denied') {
            throw new Error('Camera permission is blocked in system settings.');
          }
        }
      } catch {
        // permission.query may not be supported; ignore.
      }

      // Make sure any previous stream is fully released before acquiring a new one.
      stopCamera();
      await sleep(300);

      const stream = await requestCamera({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setStatus('active');

      // Start detection loop once the camera is active.
      if (!intervalRef.current) {
        intervalRef.current = setInterval(() => detectRef.current?.(), DETECT_INTERVAL_MS);
      }
    } catch (error) {
      console.error('Camera access failed', error);
      setStatus('error');
      setErrorMessage(getCameraErrorMessage(error));
      setEnabled(false);
    } finally {
      setLoading(false);
    }
  }, [requestCamera, stopCamera]);

  const loadModels = useCallback(async () => {
    try {
      setLoading(true);
      await Promise.all([
        faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
        faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      ]);
      modelsLoadedRef.current = true;
    } catch (error) {
      console.error('Failed to load face-api models', error);
      setStatus('error');
      setErrorMessage('Failed to load face-detection models. Please check your internet connection and try again.');
      setEnabled(false);
    } finally {
      setLoading(false);
    }
  }, []);

  const triggerAlert = useCallback(
    (title, message, shouldCallOnDrowsy = false) => {
      const now = Date.now();
      if (now - lastAlertTime.current < ALERT_COOLDOWN_MS) return;
      lastAlertTime.current = now;

      playAlertSound();
      if (navigator.vibrate) navigator.vibrate([300, 150, 300, 150, 300]);
      notifyUser(title, message);
      setAlertShown(true);
      if (shouldCallOnDrowsy) onDrowsy?.();
      setTimeout(() => setAlertShown(false), 2500);
    },
    [onDrowsy]
  );

  const detect = useCallback(async () => {
    if (isDetectingRef.current || !videoRef.current || !enabled) return;
    isDetectingRef.current = true;

    try {
      const video = videoRef.current;
      if (video.paused || video.ended || video.readyState < 2) return;

      const detection = await faceapi
        .detectSingleFace(video, new faceapi.TinyFaceDetectorOptions())
        .withFaceLandmarks();

      if (detection) {
        noFaceFrameCount.current = 0;
        const leftEye = detection.landmarks.getLeftEye();
        const rightEye = detection.landmarks.getRightEye();
        const leftEAR = calculateEAR(leftEye);
        const rightEAR = calculateEAR(rightEye);
        const avgEAR = (leftEAR + rightEAR) / 2;

        if (avgEAR < EAR_THRESHOLD) {
          drowsyFrameCount.current += 1;
        } else {
          drowsyFrameCount.current = 0;
        }

        setDebug({ ear: avgEAR.toFixed(3), drowsy: drowsyFrameCount.current, noFace: 0 });

        if (drowsyFrameCount.current > DROWSY_FRAMES_THRESHOLD) {
          console.log('Focus Guard: drowsiness detected, triggering alert');
          triggerAlert('Wake up, buddy!', 'You look sleepy — stay focused 🧸', isRunning);
        }
      } else {
        noFaceFrameCount.current += 1;
        drowsyFrameCount.current = 0;
        setDebug({ ear: 0, drowsy: 0, noFace: noFaceFrameCount.current });

        if (noFaceFrameCount.current > NO_FACE_FRAMES_THRESHOLD) {
          console.log('Focus Guard: no face detected, triggering alert');
          triggerAlert('Where did you go?', 'Focus Guard cannot see you 🧸', isRunning);
        }
      }
    } catch (error) {
      console.error('Detection error', error);
    } finally {
      isDetectingRef.current = false;
    }
  }, [enabled, isRunning, triggerAlert]);

  useEffect(() => {
    detectRef.current = detect;
  }, [detect]);

  useEffect(() => {
    if (enabled) {
      if (!modelsLoadedRef.current) {
        loadModels().then(() => startCamera());
      } else {
        startCamera();
      }
    } else {
      stopCamera();
    }
    return () => stopCamera();
  }, [enabled, loadModels, startCamera, stopCamera]);

  useEffect(() => {
    if (!enabled || !isRunning || !('wakeLock' in navigator)) return;

    navigator.wakeLock
      .request('screen')
      .then((lock) => {
        wakeLockRef.current = lock;
        lock.addEventListener('release', () => {
          wakeLockRef.current = null;
        });
      })
      .catch(() => {});
  }, [enabled, isRunning]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          {enabled ? <Camera className="w-4 h-4 text-violet-600" /> : <CameraOff className="w-4 h-4 text-stone-400" />}
          <span className="text-sm font-medium text-stone-700">Focus Guard</span>
        </div>
        <Button
          type="button"
          variant={enabled ? 'cozy' : 'secondary'}
          size="sm"
          onClick={async () => {
            if (!enabled) {
              initAudioContext();
              await requestNotificationPermission();
            }
            setEnabled(!enabled);
          }}
          isLoading={loading}
        >
          {enabled ? 'On' : 'Off'}
        </Button>
      </div>

      {enabled && status === 'error' && (
        <div className="p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-sm">
          {errorMessage || 'Camera or face-detection models failed. Check permissions and internet.'}
        </div>
      )}

      {enabled && (
        <div className="relative rounded-2xl overflow-hidden bg-stone-900 aspect-video">
          <video ref={videoRef} className="w-full h-full object-cover opacity-80" muted playsInline />
          <canvas ref={canvasRef} className="absolute inset-0 w-full h-full pointer-events-none" />
          <div className="absolute bottom-2 left-2 text-[10px] text-white/70 bg-black/40 px-2 py-1 rounded-lg">
            {status === 'active' ? `EAR ${debug.ear} | Drowsy ${debug.drowsy} | NoFace ${debug.noFace}` : status === 'error' ? 'Camera error' : 'Starting...'}
          </div>
        </div>
      )}

      {alertShown && (
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex items-center gap-2 p-3 rounded-2xl bg-rose-50 border border-rose-100 text-rose-700 text-sm"
        >
          <AlertTriangle className="w-4 h-4" />
          <span>Wake up, buddy! Stay focused 🧸</span>
        </motion.div>
      )}

      <p className="text-xs text-stone-400">
        Focus Guard uses your camera to detect drowsiness. Video never leaves your device.
      </p>
    </div>
  );
}
