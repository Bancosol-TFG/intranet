import { useEffect, useState } from "react";

const THEME_STORAGE_KEY = "bancosol-theme";
const DARK_THEME = "dark";
const LIGHT_THEME = "light";

function initialDark() {
  const stored = localStorage.getItem(THEME_STORAGE_KEY);
  if (stored) return stored === DARK_THEME;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

export function useTheme() {
  const [dark, setDark] = useState(initialDark);
  useEffect(() => {
    document.documentElement.classList.toggle(DARK_THEME, dark);
    localStorage.setItem(THEME_STORAGE_KEY, dark ? DARK_THEME : LIGHT_THEME);
  }, [dark]);
  return { dark, toggleTheme: () => setDark((current) => !current) };
}
