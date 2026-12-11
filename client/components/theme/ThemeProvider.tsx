"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import type { ReactNode } from "react";

type Theme = "light" | "dark";

interface ThemeSnapshot {
  theme: Theme;
  error: string;
}

interface ThemeContextValue {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  persistenceError: string;
}

const STORAGE_KEY = "aure-theme";
const CHANGE_EVENT = "aure-theme-change";
const SERVER_SNAPSHOT: ThemeSnapshot = { theme: "light", error: "" };
let currentSnapshot = SERVER_SNAPSHOT;
const ThemeContext = createContext<ThemeContextValue | null>(null);

function subscribeToTheme(callback: () => void) {
  window.addEventListener("storage", callback);
  window.addEventListener(CHANGE_EVENT, callback);

  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function getStoredTheme(): ThemeSnapshot {
  try {
    const snapshot = {
      theme: window.localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light",
      error: "",
    } satisfies ThemeSnapshot;
    if (
      snapshot.theme !== currentSnapshot.theme ||
      snapshot.error !== currentSnapshot.error
    ) {
      currentSnapshot = snapshot;
    }
  } catch {
    const error = "Theme preference could not be read from this browser.";
    if (currentSnapshot.error !== error) {
      currentSnapshot = { theme: currentSnapshot.theme, error };
    }
  }
  return currentSnapshot;
}

function getServerTheme(): ThemeSnapshot {
  return SERVER_SNAPSHOT;
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const storedPreference = useSyncExternalStore(
    subscribeToTheme,
    getStoredTheme,
    getServerTheme,
  );
  const [sessionTheme, setSessionTheme] = useState<Theme | null>(null);
  const [writeError, setWriteError] = useState("");
  const theme = sessionTheme ?? storedPreference.theme;
  const persistenceError = writeError || storedPreference.error;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const setTheme = useCallback((nextTheme: Theme) => {
    setSessionTheme(nextTheme);
    document.documentElement.dataset.theme = nextTheme;

    try {
      window.localStorage.setItem(STORAGE_KEY, nextTheme);
      setWriteError("");
      setSessionTheme(null);
      window.dispatchEvent(new Event(CHANGE_EVENT));
    } catch {
      setWriteError(
        "Theme changed for this session, but could not be saved in this browser.",
      );
    }
  }, []);

  const value = useMemo(
    () => ({ theme, setTheme, persistenceError }),
    [theme, setTheme, persistenceError],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const context = useContext(ThemeContext);
  if (!context) {
    throw new Error("useTheme must be used within a ThemeProvider.");
  }
  return context;
}
