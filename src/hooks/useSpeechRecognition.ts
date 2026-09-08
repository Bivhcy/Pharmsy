import { useState, useEffect, useRef, useCallback } from 'react';

// Declarations for Web Speech API
interface SpeechRecognitionEventLike extends Event {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionErrorEventLike extends Event {
  error: string;
  message?: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionInstance;
    webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
  }
}

export interface UseSpeechRecognitionReturn {
  isListening: boolean;
  transcript: string;
  isSupported: boolean;
  error: string | null;
  startListening: (lang?: string) => void;
  stopListening: () => void;
  resetTranscript: () => void;
}

/**
 * 3. خُطاف التعرف الصوتي الذكي (Web Speech API Hook)
 * يدعم الاستماع المباشر باللغة العربية (ar-SA) مع التقاط الكلمات وتحويلها فوراً لنص بحث.
 */
export function useSpeechRecognition(onResultCallback?: (text: string) => void): UseSpeechRecognitionReturn {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const isSupported = typeof window !== 'undefined' && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (err) {
        console.warn('Speech stop error:', err);
      }
    }
    setIsListening(false);
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setError(null);
  }, []);

  const startListening = useCallback((lang: string = 'ar-SA') => {
    if (!isSupported) {
      setError('التعرف الصوتي غير مدعوم في متصفحك الحالي. يرجى استخدام متصفح Google Chrome أو Edge.');
      return;
    }

    // Stop any existing instance
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // ignore
      }
    }

    try {
      const SpeechConstructor = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechConstructor) return;

      const recognition = new SpeechConstructor();
      recognition.continuous = false;
      recognition.interimResults = true;
      // Use Arabic as default with support for device variations
      recognition.lang = lang || 'ar-SA';

      recognition.onstart = () => {
        setIsListening(true);
        setError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let finalTranscript = '';
        let interimTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const result = event.results[i];
          if (result.isFinal || (result as any)[0]?.transcript) {
            finalTranscript += result[0].transcript;
          } else {
            interimTranscript += result[0].transcript;
          }
        }

        const currentText = (finalTranscript || interimTranscript).trim();
        if (currentText) {
          setTranscript(currentText);
          if (onResultCallback) {
            onResultCallback(currentText);
          }
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        console.warn('Speech recognition error:', event.error);
        if (event.error === 'not-allowed') {
          setError('تم حظر الوصول إلى الميكروفون. يرجى السماح للمتصفح بالوصول إلى الميكروفون.');
        } else if (event.error === 'no-speech') {
          setError('لم يتم سماع أي صوت. يرجى المحاولة مرة أخرى والتحدث بوضوح.');
        } else if (event.error === 'language-not-supported') {
          // If ar-SA not supported on device, try 'ar' or 'ar-EG'
          try {
            recognition.lang = 'ar';
            recognition.start();
            return;
          } catch {
            setError('تعذر ضبط لغة التعرف الصوتي على الجهاز.');
          }
        } else {
          setError(`حدث خطأ في التعرف الصوتي (${event.error})`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (err: any) {
      console.error('Failed to initialize speech recognition:', err);
      setError(err?.message || 'تعذر تشغيل الميكروفون');
      setIsListening(false);
    }
  }, [isSupported, onResultCallback]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore
        }
      }
    };
  }, []);

  return {
    isListening,
    transcript,
    isSupported,
    error,
    startListening,
    stopListening,
    resetTranscript,
  };
}
