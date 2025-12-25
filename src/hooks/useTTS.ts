/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useCallback, useRef } from 'react';

export interface TTSHook {
  speak: (text: string, onEnd?: () => void) => void;
  cancel: () => void;
  isSpeaking: boolean;
  isSupported: boolean;
  hasVoices: boolean;
}

export function useTTS(): TTSHook {
  const [isSupported, setIsSupported] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [hasVoices, setHasVoices] = useState(false);
  const synth = useRef<SpeechSynthesis | null>(null);
  const voice = useRef<SpeechSynthesisVoice | null>(null);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      synth.current = window.speechSynthesis;
      setIsSupported(true);

      const loadVoices = () => {
        const voices = synth.current?.getVoices() || [];
        if (voices.length > 0) {
          setHasVoices(true);
          // Prefer British English Female/Male, then any English
          voice.current = 
            voices.find(v => v.lang === 'en-GB' && v.name.includes('Female')) ||
            voices.find(v => v.lang === 'en-GB') ||
            voices.find(v => v.lang.startsWith('en')) ||
            voices[0];
        }
      };

      loadVoices();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = loadVoices;
      }
    }
  }, []);

  const speak = useCallback((text: string, onEnd?: () => void) => {
    if (!synth.current) return;

    // Cancel any current speaking
    synth.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    if (voice.current) {
      utterance.voice = voice.current;
    }
    
    // Adjust rate/pitch for a more natural "Examiner" tone
    utterance.rate = 0.9; // Slightly slower/clearer
    utterance.pitch = 1.0;

    utterance.onstart = () => setIsSpeaking(true);
    utterance.onend = () => {
      setIsSpeaking(false);
      if (onEnd) onEnd();
    };
    utterance.onerror = () => {
      setIsSpeaking(false);
      // Even on error, we might want to proceed
      if (onEnd) onEnd();
    };

    synth.current.speak(utterance);
  }, []);

  const cancel = useCallback(() => {
    if (synth.current) {
      synth.current.cancel();
      setIsSpeaking(false);
    }
  }, []);

  return { speak, cancel, isSpeaking, isSupported, hasVoices };
}
