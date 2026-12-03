import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { SiteConfig } from "../model/site-config.model.js";

const uiLanguage = vi.hoisted(() =>
  vi.fn<() => string | undefined>(() => "en-US"),
);
const storageSet = vi.hoisted(() => vi.fn(async () => undefined));
vi.mock("webextension-polyfill", () => ({
  default: {
    i18n: { getUILanguage: uiLanguage },
    storage: {
      local: {
        get: vi.fn(async (d: unknown) => d),
        set: storageSet,
        remove: vi.fn(async () => undefined),
      },
      onChanged: { addListener: vi.fn(), removeListener: vi.fn() },
    },
  },
}));

const { useSettingsStore } = await import("../store/settings-store.js");
const { default: OptionsComponent } = await import(
  "../options/options.component.js"
);
const { detectLanguage, isLanguage, LANGUAGES } = await import(
  "./languages.js"
);
const { MESSAGES } = await import("./messages.js");
const { getBrowserLanguages } = await import("./use-language.js");

type Language = "en" | "zh-TW" | "ja";
const ALL: Language[] = ["en", "zh-TW", "ja"];
const config: SiteConfig = {
  id: "keybr",
  siteName: "Keybr",
  readNextText: () => null,
};
const state = () => useSettingsStore.getState();
const open = () => render(<OptionsComponent config={config} />);
const setStore = (patch: Record<string, unknown>) =>
  act(() => {
    useSettingsStore.setState(patch as never);
  });
/** The language select comes first on the page, then the device layout select. */
const languageSelect = () => screen.getAllByRole("combobox")[0];
const deviceLayoutSelect = () => screen.getAllByRole("combobox")[1];

beforeEach(async () => {
  await useSettingsStore.persist.rehydrate();
  useSettingsStore.setState({
    language: null,
    layoutType: "3d",
    layout: "cc1",
    customDeviceLayouts: [],
  } as never);
  uiLanguage.mockReset();
  uiLanguage.mockReturnValue("en-US");
  storageSet.mockClear();
});

afterEach(() => {
  cleanup();
  document.documentElement.lang = "";
});

describe("detectLanguage", () => {
  it.each([
    [["ja"], "ja"],
    [["ja-JP"], "ja"],
    [["JA-jp"], "ja"],
    [["ja_JP"], "ja"],
    [["zh"], "zh-TW"],
    [["zh-TW"], "zh-TW"],
    [["zh-Hant"], "zh-TW"],
    [["zh-Hant-TW"], "zh-TW"],
    [["zh-HK"], "zh-TW"],
    [["zh-MO"], "zh-TW"],
    [["zh-CN"], "en"],
    [["zh-Hans"], "en"],
    [["zh-Hans-CN"], "en"],
    [["zh-SG"], "en"],
    [["en"], "en"],
    [["en-GB"], "en"],
    [["fr"], "en"],
    [[], "en"],
  ])("maps %j to %s", (tags, expected) => {
    expect(detectLanguage(tags)).toBe(expected);
  });

  it("uses the first language it supports, skipping the ones it does not", () => {
    expect(detectLanguage(["fr-FR", "ja-JP", "en-US"])).toBe("ja");
    expect(detectLanguage(["de", "zh-TW", "ja"])).toBe("zh-TW");
  });

  it("recognises exactly the supported language codes", () => {
    for (const { id } of LANGUAGES) expect(isLanguage(id)).toBe(true);
    for (const value of ["jp", "zh", "EN", "", null, undefined, 1])
      expect(isLanguage(value)).toBe(false);
  });
});

describe("messages", () => {
  const keys = Object.keys(MESSAGES.en).sort();
  const text = (language: Language, key: string): string => {
    const value = (
      MESSAGES[language] as unknown as Record<
        string,
        string | ((siteName: string) => string)
      >
    )[key];
    return typeof value === "function" ? value("Keybr") : value;
  };

  it("have the same entries in every language", () => {
    for (const language of ALL)
      expect(Object.keys(MESSAGES[language]).sort(), language).toEqual(keys);
  });

  it("are never empty", () => {
    for (const language of ALL) {
      for (const [key, value] of Object.entries(MESSAGES[language])) {
        const text = typeof value === "function" ? value("Keybr") : value;
        expect(text.trim(), `${language}.${key}`).not.toBe("");
      }
    }
  });

  it("put the site's name in the page title in every language", () => {
    for (const language of ALL) {
      expect(MESSAGES[language].optionsTitle("Monkeytype"), language).toContain(
        "Monkeytype CC Extension",
      );
    }
  });

  it("are translated: only the product-like words stay the same as English", () => {
    const sameAsEnglish = new Set(["layoutTypeLite"]);
    for (const language of ["zh-TW", "ja"] as const) {
      for (const key of keys) {
        if (sameAsEnglish.has(key)) {
          expect(text(language, key), `${language}.${key}`).toBe(
            text("en", key),
          );
        } else {
          expect(text(language, key), `${language}.${key}`).not.toBe(
            text("en", key),
          );
        }
      }
    }
  });

  it("keep Traditional Chinese free of Simplified-only characters", () => {
    const simplifiedOnly = /[这们为语国实说选设项储点击导档类键盘装]/;
    for (const value of Object.values(MESSAGES["zh-TW"])) {
      const text = typeof value === "function" ? value("Keybr") : value;
      expect(text).not.toMatch(simplifiedOnly);
    }
  });

  it("write Japanese in Japanese script", () => {
    // Kana or kanji: "言語" (language) has no kana in it.
    const japanese = /[\u3040-\u30ff\u4e00-\u9fff]/;
    for (const [key, value] of Object.entries(MESSAGES.ja)) {
      const text = typeof value === "function" ? value("Keybr") : value;
      if (key !== "layoutTypeLite") expect(text, key).toMatch(japanese);
    }
  });

  it("write Traditional Chinese in Chinese script", () => {
    const han = /[\u4e00-\u9fff]/;
    for (const [key, value] of Object.entries(MESSAGES["zh-TW"])) {
      const text = typeof value === "function" ? value("Keybr") : value;
      if (key !== "layoutTypeLite") expect(text, key).toMatch(han);
    }
  });
});

describe("which language the options page starts in", () => {
  it("follows the browser's UI language when none has been chosen", () => {
    uiLanguage.mockReturnValue("ja");
    open();
    expect(screen.getByText(MESSAGES.ja.selectLayoutType)).toBeTruthy();
    expect(document.documentElement.lang).toBe("ja");
    expect(document.title).toBe(MESSAGES.ja.optionsTitle("Keybr"));
  });

  it("maps regional codes such as ja-JP and zh-Hant-TW", () => {
    uiLanguage.mockReturnValue("zh-Hant-TW");
    open();
    expect(screen.getByText(MESSAGES["zh-TW"].selectLayoutType)).toBeTruthy();
    expect(document.documentElement.lang).toBe("zh-TW");
    cleanup();
    uiLanguage.mockReturnValue("ja-JP");
    open();
    expect(screen.getByText(MESSAGES.ja.selectLayoutType)).toBeTruthy();
  });

  it("uses English for Simplified Chinese and for languages it does not offer", () => {
    uiLanguage.mockReturnValue("zh-CN");
    open();
    expect(screen.getByText(MESSAGES.en.selectLayoutType)).toBeTruthy();
    cleanup();
    uiLanguage.mockReturnValue("fr");
    open();
    expect(screen.getByText(MESSAGES.en.selectLayoutType)).toBeTruthy();
  });

  it("falls back to the page languages when the browser reports no UI language", () => {
    uiLanguage.mockReturnValue(undefined);
    expect(getBrowserLanguages()).toEqual([...navigator.languages]);
    open();
    expect(screen.getByText(MESSAGES.en.selectLayoutType)).toBeTruthy();
  });

  it("puts the UI language before the page languages", () => {
    uiLanguage.mockReturnValue("ja");
    expect(getBrowserLanguages()[0]).toBe("ja");
  });

  it("prefers the language the user chose over the browser's", () => {
    uiLanguage.mockReturnValue("ja");
    setStore({ language: "zh-TW" });
    open();
    expect(screen.getByText(MESSAGES["zh-TW"].selectLayoutType)).toBeTruthy();
    expect(screen.queryByText(MESSAGES.ja.selectLayoutType)).toBeNull();
  });

  it("ignores a saved value that is not a supported language", () => {
    uiLanguage.mockReturnValue("ja");
    setStore({ language: "jp" });
    open();
    expect(screen.getByText(MESSAGES.ja.selectLayoutType)).toBeTruthy();
  });
});

describe.each(ALL)("the options page in %s", (language) => {
  const m = MESSAGES[language];
  beforeEach(() => setStore({ language }));

  it("shows every setting in that language", () => {
    open();
    expect(screen.getByText(m.optionsTitle("Keybr"))).toBeTruthy();
    for (const text of [
      m.selectLayoutType,
      m.layoutType3d,
      m.layoutTypeLite,
      m.importDeviceLayout,
      m.chooseFile,
      m.selectDeviceLayout,
      m.exportDeviceLayout,
      m.showThumb3Switch,
      m.highlightKeys,
      m.selectOsKeyboardLayout,
    ]) {
      expect(screen.getAllByText(text), text).toHaveLength(1);
    }
    expect(document.documentElement.lang).toBe(language);
  });

  it("names the 3D presets in that language, keeping the product names", async () => {
    open();
    fireEvent.mouseDown(deviceLayoutSelect());
    const names = within(await screen.findByRole("listbox"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(names).toEqual([
      `CharaChorder One / CharaChorder Two / CCU - ${m.presetDefault}`,
      `Master Forge - ${m.presetDefault}`,
      `CharaChorder One / CharaChorder Two / CCU - ${m.presetLeftHandOnly}`,
      `CharaChorder One / CharaChorder Two / CCU - ${m.presetRightHandOnly}`,
    ]);
  });

  it("names the Lite preset in that language", async () => {
    setStore({ layoutType: "lite", layout: "cclite" });
    open();
    fireEvent.mouseDown(deviceLayoutSelect());
    const names = within(await screen.findByRole("listbox"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(names).toEqual([`CharaChorder Lite - ${m.presetDefault}`]);
  });

  it("says a setting was saved in that language", () => {
    open();
    expect(screen.queryByText(m.settingSaved)).toBeNull();
    fireEvent.click(screen.getByText(m.layoutTypeLite));
    expect(screen.getByText(m.settingSaved)).toBeTruthy();
  });

  it("leaves no English interface text behind", () => {
    if (language === "en") return;
    const { container } = open();
    for (const english of [
      "Select a",
      "Choose File",
      "Export",
      "Highlight Keys",
      "Show Thumb",
      "Setting saved",
      "Default",
      "Left Hand Only",
      "Right Hand Only",
      "Optional",
      "Options",
      "input device",
    ]) {
      expect(container.textContent, english).not.toContain(english);
    }
  });
});

describe("the language select", () => {
  it("offers each language under its own name", async () => {
    open();
    fireEvent.mouseDown(languageSelect());
    const names = within(await screen.findByRole("listbox"))
      .getAllByRole("option")
      .map((o) => o.textContent);
    expect(names).toEqual(["English", "繁體中文", "日本語"]);
  });

  it("is named in the page's language", () => {
    setStore({ language: "ja" });
    open();
    expect(
      screen.getByRole("combobox", { name: MESSAGES.ja.language }),
    ).toBeTruthy();
  });

  it("switches the whole page, says so in the new language, and saves the choice", async () => {
    open();
    fireEvent.mouseDown(languageSelect());
    fireEvent.click(await screen.findByRole("option", { name: "日本語" }));
    expect(state().language).toBe("ja");
    expect(screen.getByText(MESSAGES.ja.selectLayoutType)).toBeTruthy();
    expect(screen.queryByText(MESSAGES.en.selectLayoutType)).toBeNull();
    expect(screen.getByText(MESSAGES.ja.settingSaved)).toBeTruthy();
    expect(document.documentElement.lang).toBe("ja");
    expect(document.title).toBe(MESSAGES.ja.optionsTitle("Keybr"));
    await waitFor(() =>
      expect(storageSet).toHaveBeenCalledWith(
        expect.objectContaining({ language: "ja" }),
      ),
    );
  });

  it("can switch back to English, and from there to Traditional Chinese", async () => {
    setStore({ language: "ja" });
    open();
    fireEvent.mouseDown(languageSelect());
    fireEvent.click(await screen.findByRole("option", { name: "English" }));
    expect(screen.getByText(MESSAGES.en.selectLayoutType)).toBeTruthy();
    fireEvent.mouseDown(languageSelect());
    fireEvent.click(await screen.findByRole("option", { name: "繁體中文" }));
    expect(screen.getByText(MESSAGES["zh-TW"].selectLayoutType)).toBeTruthy();
    expect(state().language).toBe("zh-TW");
  });

  it("does not change the other settings", async () => {
    setStore({ layoutType: "lite", layout: "cclite" });
    open();
    fireEvent.mouseDown(languageSelect());
    fireEvent.click(await screen.findByRole("option", { name: "日本語" }));
    expect(state().layoutType).toBe("lite");
    expect(state().layout).toBe("cclite");
  });
});
