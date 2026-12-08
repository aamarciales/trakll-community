import type { UiLanguagePreference } from "@timeflow/shared";
import { useLanguage, useT } from "../lib/i18n";

interface LanguageSelectorProps {
  className?: string;
  selectClassName?: string;
}

export function LanguageSelector({
  className,
  selectClassName,
}: LanguageSelectorProps) {
  const t = useT();
  const { preference, setLanguagePreference } = useLanguage();

  return (
    <div className={className}>
      <label className="mb-1.5 block text-[13px] font-medium">
        {t.settings.language}
      </label>
      <p className="mb-2 text-[12px] text-text-muted">
        {t.settings.languageHint}
      </p>
      <select
        className={selectClassName ?? "input w-full max-w-xs"}
        value={preference}
        onChange={(e) =>
          setLanguagePreference(e.target.value as UiLanguagePreference)
        }
      >
        <option value="auto">{t.settings.languageAuto}</option>
        <option value="en">{t.settings.languageEn}</option>
        <option value="es">{t.settings.languageEs}</option>
      </select>
    </div>
  );
}
