"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronDown, Moon, Sun } from "lucide-react";

import { useTheme } from "@/components/theme/ThemeProvider";
import styles from "./Settings.module.css";

const SettingsPage = () => {
  const { theme, setTheme, persistenceError } = useTheme();
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || !menuRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const selectTheme = (nextTheme: "light" | "dark") => {
    setTheme(nextTheme);
    setIsOpen(false);
  };

  return (
    <main className={`${styles.settingsPage} aurePage`}>
      <header className="aureHeader">
        <h1>Settings</h1>
        <p>Manage your account and application preferences.</p>
      </header>

      <section className={`${styles.themeCard} aureCard`} aria-labelledby="appearance-heading">
        <div className={styles.cardCopy}>
          <h2 id="appearance-heading">Appearance</h2>
          <p>Choose the color theme used across AURE.</p>
        </div>

        <div className={styles.themeControl} ref={menuRef}>
          <span className={styles.controlLabel}>Color theme</span>
          <button
            type="button"
            className={styles.themeButton}
            aria-haspopup="menu"
            aria-expanded={isOpen}
            onClick={() => setIsOpen((open) => !open)}
          >
            {theme === "dark" ? <Moon aria-hidden="true" /> : <Sun aria-hidden="true" />}
            <span>{theme === "dark" ? "Dark (Visual Studio Code)" : "Light"}</span>
            <ChevronDown className={styles.chevron} aria-hidden="true" />
          </button>

          {isOpen && (
            <div className={styles.themeMenu} role="menu" aria-label="Color theme">
              <button
                type="button"
                role="menuitemradio"
                aria-checked={theme === "light"}
                className={styles.themeOption}
                onClick={() => selectTheme("light")}
              >
                <Sun aria-hidden="true" />
                <span>Light</span>
                {theme === "light" && <Check className={styles.check} aria-hidden="true" />}
              </button>
              <button
                type="button"
                role="menuitemradio"
                aria-checked={theme === "dark"}
                className={styles.themeOption}
                onClick={() => selectTheme("dark")}
              >
                <Moon aria-hidden="true" />
                <span>Dark (Visual Studio Code)</span>
                {theme === "dark" && <Check className={styles.check} aria-hidden="true" />}
              </button>
            </div>
          )}
        </div>

        {persistenceError && (
          <p className={styles.persistenceError} role="status">
            {persistenceError}
          </p>
        )}
      </section>
    </main>
  );
};

export default SettingsPage;
