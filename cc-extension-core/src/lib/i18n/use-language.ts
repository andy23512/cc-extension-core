import browser from "webextension-polyfill";
import { useSettingsStore } from "../store/settings-store.js";
import { detectLanguage, isLanguage } from "./languages.js";
import type { Language } from "./languages.js";
import { MESSAGES } from "./messages.js";
import type { Messages } from "./messages.js";

/** The browser's UI language first, then the languages the user prefers for web pages. */
export function getBrowserLanguages(): string[] {
  const preferred = navigator.languages?.length
    ? [...navigator.languages]
    : [navigator.language];
  const ui = browser.i18n?.getUILanguage?.();
  return ui ? [ui, ...preferred] : preferred;
}

/**
 * The language of the options page: the one the user chose, or else the browser's.
 * A saved value that is not a supported language is ignored.
 */
export function useLanguage(): {
  language: Language;
  setLanguage: (language: Language) => void;
  messages: Messages;
} {
  const saved = useSettingsStore.use.language();
  const set = useSettingsStore.use.set();
  const language = isLanguage(saved)
    ? saved
    : detectLanguage(getBrowserLanguages());
  return {
    language,
    setLanguage: (next) => set("language", next),
    messages: MESSAGES[language],
  };
}
