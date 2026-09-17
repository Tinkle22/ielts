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
    setIsSpeaking(true);

    // Voice comes from server AI_TTS_VOICE so it stays in sync with the OpenRouter TTS model.
    const params = new URLSearchParams({
      text: trimmed,
      format: 'mp3'
    });

    const url = `/api/tts?${params.toString()}`;
    
    audioRef.current.src = url;
    audioRef.current.onended = () => {
      setIsSpeaking(false);
      if (onEnd) onEnd();
    };
    audioRef.current.onerror = () => {
      setIsSpeaking(false);
      // Fallback: if GET fails (e.g. text too long), we could use POST, 
      // but for now just call onEnd
      if (onEnd) onEnd();
    };
    
    void audioRef.current.play().catch(err => {
        console.error("Playback failed:", err);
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
