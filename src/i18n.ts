export type Language = 'zh-CN' | 'en';
export type Translate = (chinese: string, english: string) => string;
export type LocalizedText = [chinese: string, english: string];

export const languageStorageKey = 'redcard_ui_language';

export function readLanguage(): Language {
  try {
    return localStorage.getItem(languageStorageKey) === 'en' ? 'en' : 'zh-CN';
  } catch {
    return 'zh-CN';
  }
}
