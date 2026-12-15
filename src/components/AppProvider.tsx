"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { DEFAULT_LOCALE, DICT, Locale, normalizeLocale } from "@/lib/i18n";

export interface SashInput {
  sashIndex: number;
  widthCm: number;
  heightCm: number;
}

export interface ConfigWindowItem {
  id: string;
  windowLabel: string;
  productId: string;
  productSlug: string;
  productNameRu: string;
  productNameUz: string;
  calcRuleType: string;
  fabricId: string;
  fabricNameRu: string;
  fabricNameUz: string;
  fabricSku: string;
  fabricColorHex: string;
  pricePerSqmUzs: number;
  optionsCostUzs?: number;
  plisseUpToHalfUzs?: number | null;
  plisseUpToOneUzs?: number | null;
  isDemoFabric: boolean;
  controlSide: "LEFT" | "RIGHT";
  controlSideOptionId?: string | null;
  mountTypeCode: string;
  mechanismCode: string;
  selectedOptionIds: string[];
  sashes: SashInput[];
  stripePhasePercent?: number;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: "BUYER" | "SELLER" | "ADMIN";
}

interface AppContextValue {
  locale: Locale;
  setLocale: (loc: Locale) => void;
  t: (typeof DICT)[Locale];
  windows: ConfigWindowItem[];
  addWindow: (w: ConfigWindowItem) => void;
  updateWindow: (id: string, w: ConfigWindowItem) => void;
  removeWindow: (id: string) => void;
  clearWindows: () => void;
  user: AuthUser | null;
  refreshUser: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

const LOCALE_KEY = "combo_uz_locale";
const WINDOWS_KEY = "combo_uz_windows";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(DEFAULT_LOCALE);
  const [windows, setWindows] = useState<ConfigWindowItem[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [hydrated, setHydrated] = useState(false);

  const refreshUser = async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user ?? null);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    }
  };

  useEffect(() => {
    try {
      const savedLocale = localStorage.getItem(LOCALE_KEY);
      if (savedLocale) {
        setLocaleState(normalizeLocale(savedLocale));
      }
      const savedWindows = localStorage.getItem(WINDOWS_KEY);
      if (savedWindows) {
        const parsed = JSON.parse(savedWindows);
        if (Array.isArray(parsed)) {
          setWindows(parsed);
        }
      }
    } catch {
      // ignore storage errors
    }
    setHydrated(true);
    refreshUser();
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
    if (!hydrated) return;
    try {
      localStorage.setItem(LOCALE_KEY, locale);
    } catch {
      // ignore
    }
  }, [locale, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WINDOWS_KEY, JSON.stringify(windows));
    } catch {
      // ignore
    }
  }, [windows, hydrated]);

  const setLocale = (loc: Locale) => {
    setLocaleState(loc);
  };

  const addWindow = (w: ConfigWindowItem) => {
    setWindows((prev) => [...prev, w]);
  };

  const updateWindow = (id: string, w: ConfigWindowItem) => {
    setWindows((prev) => prev.map((item) => (item.id === id ? w : item)));
  };

  const removeWindow = (id: string) => {
    setWindows((prev) => prev.filter((item) => item.id !== id));
  };

  const clearWindows = () => {
    setWindows([]);
  };

  const t = DICT[locale];

  return (
    <AppContext.Provider
      value={{
        locale,
        setLocale,
        t,
        windows,
        addWindow,
        updateWindow,
        removeWindow,
        clearWindows,
        user,
        refreshUser,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return ctx;
}
