'use client';

import { useCallback, useEffect, useState } from 'react';

export type VisualLang = 'en' | 'tenglish';

const STORAGE_KEY = 'spura_visual_lang';
const CHANGE_EVENT = 'spura:visual-lang-changed';

export function readVisualLang(): VisualLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === 'tenglish' ? 'tenglish' : 'en';
  } catch {
    return 'en';
  }
}

export function writeVisualLang(lang: VisualLang): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    // Ignore storage errors in private mode
  }
  window.dispatchEvent(new CustomEvent<VisualLang>(CHANGE_EVENT, { detail: lang }));
}

export function useVisualLang(): [VisualLang, (next: VisualLang) => void] {
  const [lang, setLangState] = useState<VisualLang>('en');

  useEffect(() => {
    setLangState(readVisualLang());
    const onChange = (ev: Event) => {
      const detail = (ev as CustomEvent<VisualLang>).detail;
      if (detail === 'en' || detail === 'tenglish') {
        setLangState(detail);
      }
    };
    window.addEventListener(CHANGE_EVENT, onChange);
    return () => window.removeEventListener(CHANGE_EVENT, onChange);
  }, []);

  const setLang = useCallback((next: VisualLang) => {
    setLangState(next);
    writeVisualLang(next);
  }, []);

  return [lang, setLang];
}
