import { isRouteErrorResponse, useRouteError } from "react-router-dom";
import { t } from "../lib/i18n";

/** Replaces React Router's default stack dump when a suite route throws. */
export function RouteErrorPage() {
  const error = useRouteError();
  if (error) console.error(error);

  const detail = isRouteErrorResponse(error)
    ? error.statusText
    : error instanceof Error
      ? error.message
      : null;

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
      <h1 className="text-lg font-semibold">{t.common.routeErrorTitle}</h1>
      <p className="max-w-md text-sm text-[var(--ink-2)]">
        {t.common.routeErrorBody}
      </p>
      {detail ? (
        <p className="max-w-md text-xs text-[var(--ink-3)]">{detail}</p>
      ) : null}
      <button
        type="button"
        className="btn btn-dark hover"
        onClick={() => window.location.reload()}
      >
        {t.common.reload}
      </button>
    </div>
  );
}
