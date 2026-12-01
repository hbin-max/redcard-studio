import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { english } from './english';

export type Language = 'zh-CN' | 'en';
const storageKey = 'redcard_language';
const LanguageContext = createContext<{ language: Language; setLanguage: (language: Language) => void }>({
  language: 'zh-CN',
  setLanguage: () => {},
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      return localStorage.getItem(storageKey) === 'en' ? 'en' : 'zh-CN';
    } catch {
      return 'zh-CN';
    }
  });

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = `${translate(language, '小红书干货/测评图文生成器')} - RedCard Studio`;
    try {
      localStorage.setItem(storageKey, language);
    } catch {
      // The choice still applies while the app is open if storage is blocked.
    }
  }, [language]);

  return <LanguageContext.Provider value={{ language, setLanguage }}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function useTranslate() {
  const { language } = useLanguage();
  return (message: string, ...values: (string | number)[]) => translate(language, message, ...values);
}

export function localizeOperationMessage(t: ReturnType<typeof useTranslate>, message: string) {
  const httpError = /^在线生成失败（(HTTP \d+)），已使用本地模板。$/.exec(message);
  return httpError ? t('在线生成失败（{0}），已使用本地模板。', httpError[1]) : t(message);
}

export function translate(language: Language, message: string, ...values: (string | number)[]) {
  const template = language === 'en' && Object.hasOwn(english, message) ? english[message] : message;
  return template.replace(/\{(\d+)\}/g, (placeholder, index: string) => String(values[Number(index)] ?? placeholder));
}
