import type { ReactNode } from "react";
import { Glyph } from "./Glyph";
import { StatusText } from "./Badge";
import { useOpenCommandPalette } from "../CommandPalette";
import { t } from "../../lib/i18n";

type TfTopbarProps = {
  title: string;
  subtitle?: ReactNode;
  titleGlyph?: { label: string; color: string };
  titleStatus?: { variant: "rec" | "amber" | "stop" | "mute"; label: string };
  titleAddon?: ReactNode;
  detailTitle?: boolean;
  leading?: ReactNode;
  actions?: ReactNode;
};

export function TfTopbar({
  title,
  subtitle,
  titleGlyph,
  titleStatus,
  titleAddon,
  detailTitle,
  leading,
  actions,
}: TfTopbarProps) {
  const subContent =
    titleStatus && typeof subtitle === "string" ? (
      <>
        {subtitle} ·{" "}
        <StatusText variant={titleStatus.variant}>
          {titleStatus.label}
        </StatusText>
      </>
    ) : (
      subtitle
    );

  return (
    <header className="tf-top no-print shrink-0">
      {leading}
      <div
        className={
          titleGlyph
            ? "titles flex min-w-0 items-center gap-3"
            : "titles min-w-0"
        }
      >
        {titleGlyph ? (
          <Glyph
            label={titleGlyph.label}
            color={titleGlyph.color}
            size={44}
            radius={13}
          />
        ) : null}
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
            <h1
              className="truncate"
              style={{
                fontSize: detailTitle || titleGlyph ? 24 : undefined,
                letterSpacing:
                  detailTitle || titleGlyph ? "-0.02em" : undefined,
              }}
            >
              {title}
            </h1>
            {titleAddon}
          </div>
          {subContent ? <div className="sub">{subContent}</div> : null}
        </div>
      </div>
      <div className="grow" />
      {actions ? <div className="tf-top-actions">{actions}</div> : null}
    </header>
  );
}

export function TfSearchPill() {
  const openCommand = useOpenCommandPalette();

  return (
    <button
      type="button"
      className="pill hover max-lg:hidden"
      aria-label={t.foco.search}
      onClick={openCommand}
    >
      <svg
        viewBox="0 0 24 24"
        width={15}
        height={15}
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        aria-hidden
      >
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="M15.5 15.5L20 20" />
      </svg>
      {t.foco.search}
      <span className="kbd">⌘K</span>
    </button>
  );
}
