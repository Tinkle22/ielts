import { useState, useEffect, useCallback, useRef } from 'react';

export interface TTSHook {
  speak: (text: string, onEnd?: () => void) => void;
  cancel: () => void;
  isSpeaking: boolean;
  isSupported: boolean;
  hasVoices: boolean;
}

export function useTTS(): TTSHook {
  const [isSupported] = useState(() => typeof window !== 'undefined' && typeof Audio !== 'undefined');
  const [isSpeaking, setIsSpeaking] = useState(false);
  const hasVoices = true;
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.src = '';
      }
      if (audioUrlRef.current) {
        URL.revokeObjectURL(audioUrlRef.current);
        audioUrlRef.current = null;
      }
    };
  }, []);

  const speak = useCallback((text: string, onEnd?: () => void) => {
    if (typeof window === 'undefined') return;
    const trimmed = text.trim();
    if (!trimmed) return;

    abortRef.current?.abort();
    abortRef.current = new AbortController();

    if (!audioRef.current) {
      audioRef.current = new Audio();
    }

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }

    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    audioRef.current.onended = null;
    audioRef.current.onerror = null;

    setIsSpeaking(true);

    const controller = abortRef.current;
    fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: trimmed, voice: 'nova', format: 'mp3' }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (!res.ok) {
          const payload = await res.json().catch(() => null);
          const message = (payload as { error?: string } | null)?.error ?? `TTS failed (${res.status})`;
          throw new Error(message);
        }
        return res.blob();
      })
      .then((blob) => {
        if (!audioRef.current) return;
        const url = URL.createObjectURL(blob);
        audioUrlRef.current = url;
        audioRef.current.src = url;
        audioRef.current.onended = () => {
          setIsSpeaking(false);
          if (onEnd) onEnd();
        };
        audioRef.current.onerror = () => {
          setIsSpeaking(false);
          if (onEnd) onEnd();
        };
        void audioRef.current.play();
      })
      .catch((err) => {
        if ((err as { name?: string }).name === 'AbortError') return;
        console.error(err);
        setIsSpeaking(false);
        if (onEnd) onEnd();
      });
  }, []);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setIsSpeaking(false);
  }, []);

  return { speak, cancel, isSpeaking, isSupported, hasVoices };
}
