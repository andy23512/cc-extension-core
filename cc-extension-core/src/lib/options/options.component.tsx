import {
  AppBar,
  Autocomplete,
  Box,
  Button,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Select,
  SelectChangeEvent,
  Snackbar,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { ChangeEvent, MouseEvent, useEffect, useState } from "react";
import {
  downloadDeviceLayout,
  KeyboardLayout,
  LayoutType,
} from "tangent-cc-lib";
import { KEYBOARD_LAYOUTS } from "../data/keyboard-layouts.js";
import { isLanguage, LANGUAGES } from "../i18n/languages.js";
import { useLanguage } from "../i18n/use-language.js";
import { SiteConfig } from "../model/site-config.model.js";
import { useSettingsStore } from "../store/settings-store.js";
import {
  findDeviceLayoutForExport,
  parseDeviceLayoutFromBackup,
  upsertDeviceLayout,
} from "../util/device-layout-import.util.js";

interface OptionsComponentProps {
  config: SiteConfig;
}

export const OptionsComponent = ({ config }: OptionsComponentProps) => {
  const layoutType = useSettingsStore.use.layoutType();
  const isLiteLayoutType = layoutType === "lite";
  const layout = useSettingsStore.use.currentLayout();
  const customDeviceLayouts = useSettingsStore.use.currentCustomDeviceLayouts();
  const selectedKeyboardLayoutId =
    useSettingsStore.use.selectedKeyboardLayoutId();
  const showThumb3Switch = useSettingsStore.use.showThumb3Switch();
  const highlightKeysEnabled = useSettingsStore.use.highlightKeysEnabled();
  const setSettings = useSettingsStore.use.set();
  const { language, setLanguage, messages } = useLanguage();

  // Only whether to show the message is kept, so it is worded in the language shown *now*
  // (changing the language is itself a saved setting).
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    document.documentElement.lang = language;
    document.title = messages.optionsTitle(config.siteName);
  }, [language, messages, config.siteName]);

  const defaultKeyboardLayout = KEYBOARD_LAYOUTS.find(
    (k) => k.id === "us",
  ) as KeyboardLayout;
  const selectedKeyboardLayout =
    KEYBOARD_LAYOUTS.find((k) => k.id === selectedKeyboardLayoutId) ??
    defaultKeyboardLayout;

  const handleLayoutTypeChange = (
    _: MouseEvent<HTMLElement>,
    nextLayoutType: LayoutType,
  ) => {
    setSettings("layoutType", nextLayoutType);
    showSavedMessage();
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files === null || files.length === 0) {
      return;
    }
    const file = files[0];
    const reader = new FileReader();

    reader.onload = (e) => {
      if (!e.target?.result) {
        return;
      }
      const data = JSON.parse(e.target.result as string);
      const deviceLayout = parseDeviceLayoutFromBackup(
        data,
        file.name,
        isLiteLayoutType,
      );
      if (!deviceLayout) {
        return;
      }
      setSettings("layout", deviceLayout.id);
      setSettings(
        "customDeviceLayouts",
        upsertDeviceLayout(customDeviceLayouts, deviceLayout),
      );
      showSavedMessage();
    };
    reader.readAsText(file);
  };

  const handleLayoutChange = (event: SelectChangeEvent) => {
    const nextLayout = event.target.value;
    const nextShowThumb3Switch =
      nextLayout === "m4g"
        ? false
        : nextLayout === "cc1"
        ? true
        : showThumb3Switch;
    setSettings("layout", nextLayout);
    setSettings("showThumb3Switch", nextShowThumb3Switch);
    showSavedMessage();
  };

  const handleShowThumb3SwitchChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const value = event.target.checked;
    setSettings("showThumb3Switch", value);
    showSavedMessage();
  };

  const handleHighlightKeysEnabledChange = (
    event: ChangeEvent<HTMLInputElement>,
  ) => {
    const value = event.target.checked;
    setSettings("highlightKeysEnabled", value);
    showSavedMessage();
  };

  const handleSelectedKeyboardLayoutChange = (
    _: any,
    newValue: KeyboardLayout | null,
  ) => {
    const value = newValue?.id ?? "us";
    setSettings("selectedKeyboardLayoutId", value);
    showSavedMessage();
  };

  const handleLanguageChange = (event: SelectChangeEvent) => {
    if (isLanguage(event.target.value)) {
      setLanguage(event.target.value);
      showSavedMessage();
    }
  };

  const getKeyboardLayoutOptionLabel = (keyboardLayout: KeyboardLayout) =>
    keyboardLayout.name;

  function showSavedMessage() {
    setSaved(true);
    const id = setTimeout(() => {
      setSaved(false);
    }, 1000);
    return () => clearTimeout(id);
  }

  function handleDeviceLayoutExport() {
    const deviceLayout = findDeviceLayoutForExport(
      layout,
      customDeviceLayouts,
      isLiteLayoutType,
    );
    if (!deviceLayout) {
      return;
    }
    downloadDeviceLayout(deviceLayout);
  }

  return (
    <Box sx={{ maxWidth: "800px", mx: "auto" }}>
      <AppBar enableColorOnDark={true} position="static">
        <Typography variant="h6" sx={{ mx: 2 }}>
          {messages.optionsTitle(config.siteName)}
        </Typography>
      </AppBar>
      <div className="p-3 flex flex-col items-center">
        <div className="mt-4">
          <Box sx={{ display: "flex", justifyContent: "flex-end", mb: 2 }}>
            <Select
              size="small"
              value={language}
              onChange={handleLanguageChange}
              inputProps={{ "aria-label": messages.language }}
            >
              {LANGUAGES.map(({ id, name }) => (
                <MenuItem key={id} value={id}>
                  {name}
                </MenuItem>
              ))}
            </Select>
          </Box>
          <ol className="list-inside list-decimal text-base space-y-2">
            <li>
              {messages.selectLayoutType}
              <br />
              <ToggleButtonGroup
                sx={{ mt: 1 }}
                color="primary"
                value={layoutType}
                exclusive
                onChange={handleLayoutTypeChange}
              >
                <ToggleButton value="3d">{messages.layoutType3d}</ToggleButton>
                <ToggleButton value="lite">
                  {messages.layoutTypeLite}
                </ToggleButton>
              </ToggleButtonGroup>
            </li>
            <li>
              {messages.importDeviceLayout}
              <br />
              <Button
                sx={{ mt: 1 }}
                component="label"
                role={undefined}
                variant="contained"
                tabIndex={-1}
              >
                {messages.chooseFile}
                <input
                  className="opacity-0 size-[1px]"
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                ></input>
              </Button>
            </li>
            <li>
              {messages.selectDeviceLayout}
              <div className="mt-2 flex gap-2">
                {isLiteLayoutType ? (
                  <Select value={layout} onChange={handleLayoutChange}>
                    <MenuItem value="cclite">
                      CharaChorder Lite - {messages.presetDefault}
                    </MenuItem>
                    {customDeviceLayouts.map((layout) => (
                      <MenuItem value={layout.id}>{layout.name}</MenuItem>
                    ))}
                  </Select>
                ) : (
                  <Select value={layout} onChange={handleLayoutChange}>
                    <MenuItem value="cc1">
                      CharaChorder One / CharaChorder Two / CCU -{" "}
                      {messages.presetDefault}
                    </MenuItem>
                    <MenuItem value="m4g">
                      Master Forge - {messages.presetDefault}
                    </MenuItem>
                    <MenuItem value="cc1-left-hand-only">
                      CharaChorder One / CharaChorder Two / CCU -{" "}
                      {messages.presetLeftHandOnly}
                    </MenuItem>
                    <MenuItem value="cc1-right-hand-only">
                      CharaChorder One / CharaChorder Two / CCU -{" "}
                      {messages.presetRightHandOnly}
                    </MenuItem>
                    {customDeviceLayouts.map((layout) => (
                      <MenuItem value={layout.id}>{layout.name}</MenuItem>
                    ))}
                  </Select>
                )}
                <Button
                  component="label"
                  role={undefined}
                  variant="outlined"
                  tabIndex={-1}
                  onClick={handleDeviceLayoutExport}
                >
                  {messages.exportDeviceLayout}
                </Button>
              </div>
            </li>
            <li>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={showThumb3Switch}
                    disabled={isLiteLayoutType}
                    onChange={handleShowThumb3SwitchChange}
                  />
                }
                label={messages.showThumb3Switch}
              />
            </li>
            <li>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={highlightKeysEnabled}
                    onChange={handleHighlightKeysEnabledChange}
                  />
                }
                label={messages.highlightKeys}
              />
            </li>
            <li>
              {messages.selectOsKeyboardLayout}
              <br />
              <Autocomplete
                sx={{ mt: 1 }}
                options={KEYBOARD_LAYOUTS}
                getOptionLabel={getKeyboardLayoutOptionLabel}
                defaultValue={defaultKeyboardLayout}
                value={selectedKeyboardLayout}
                onChange={handleSelectedKeyboardLayoutChange}
                renderInput={(params) => <TextField {...params}></TextField>}
              ></Autocomplete>
            </li>
          </ol>
          <Snackbar
            open={saved}
            message={saved ? messages.settingSaved : ""}
            anchorOrigin={{ horizontal: "center", vertical: "top" }}
          ></Snackbar>
        </div>
      </div>
    </Box>
  );
};

export default OptionsComponent;
