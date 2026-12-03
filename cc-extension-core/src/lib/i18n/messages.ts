import { DEFAULT_LANGUAGE } from "./languages.js";
import type { Language } from "./languages.js";
import { en } from "./messages/en.js";
import { ja } from "./messages/ja.js";
import { zhTW } from "./messages/zh-TW.js";

/** Every piece of text on the options page. Product names are kept in their original form. */
export interface Messages {
  /** The page title, e.g. "Keybr CC Extension - Options". */
  optionsTitle: (siteName: string) => string;
  language: string;
  selectLayoutType: string;
  layoutType3d: string;
  layoutTypeLite: string;
  importDeviceLayout: string;
  chooseFile: string;
  selectDeviceLayout: string;
  exportDeviceLayout: string;
  /** The ending of a preset's name, e.g. "Default" in "Master Forge - Default". */
  presetDefault: string;
  presetLeftHandOnly: string;
  presetRightHandOnly: string;
  showThumb3Switch: string;
  highlightKeys: string;
  selectOsKeyboardLayout: string;
  settingSaved: string;
  /** The three lines of the help popover on the overlay's info button. */
  overlayHelpMove: string;
  overlayHelpOpacity: string;
  overlayHelpReset: string;
}

export const MESSAGES: Record<Language, Messages> = {
  en,
  "zh-TW": zhTW,
  ja,
};

export const DEFAULT_MESSAGES = MESSAGES[DEFAULT_LANGUAGE];
