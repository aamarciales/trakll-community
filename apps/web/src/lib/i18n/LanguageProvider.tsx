import {
  createContext,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { UiLanguage, UiLanguagePreference } from "@timeflow/shared";
import {
  getMessages,
  getResolvedLanguage,
  initLanguage,
  loadLanguagePreference,
  saveLanguagePreference,
  type UiMessages,
} from "./language-state";

interface LanguageContextValue {
  language: UiLanguage;
  preference: UiLanguagePreference;
  messages: UiMessages;
  setLanguagePreference: (next: UiLanguagePreference) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<UiLanguage>(() => initLanguage());
  const [preference, setPreference] = useState<UiLanguagePreference>(() =>
    loadLanguagePreference(),
  );

  const value = useMemo(
    (): LanguageContextValue => ({
      language,
      preference,
      messages: getMessages(),
      setLanguagePreference: (next) => {
        saveLanguagePreference(next);
        setPreference(next);
        setLanguage(getResolvedLanguage());
      },
    }),
    [language, preference],
  );

  return (
    <LanguageContext.Provider value={value}>
      <div key={language} className="contents">
        {children}
      </div>
    </LanguageContext.Provider>
  );
}

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error("useLanguage must be used within LanguageProvider");
  }
  return ctx;
}

export function useT(): UiMessages {
  return useLanguage().messages;
}
