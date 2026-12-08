import { ClerkAuthPanel } from "../../../../components/ClerkAuthPanel";
import { Link } from "react-router-dom";
import { isNativeMode, withNativeParam } from "@finance/lib/desktop-mode";
import { useT } from "../../../../lib/i18n";

export function SignedOutLanding() {
  const f = useT().finance;

  if (isNativeMode()) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-bg p-4">
        <div className="mb-8 max-w-sm text-center">
          <h1 className="text-3xl font-extrabold tracking-[-0.02em] text-text">
            {f.nav.brand}
          </h1>
          <p className="mt-2 text-text-muted">{f.error.nativeHint}</p>
        </div>
        <Link
          to={withNativeParam("/")}
          className="inline-flex h-11 items-center justify-center rounded-[13px] bg-text px-5 text-sm font-semibold text-bg"
        >
          {f.error.goToTrack}
        </Link>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-bg p-4">
      <div className="mb-8 text-center">
        <h1 className="text-3xl font-extrabold tracking-[-0.02em] text-text">
          {f.nav.brand}
        </h1>
        <p className="mt-2 text-text-muted">{f.error.signIn}</p>
      </div>
      <ClerkAuthPanel redirectTo="/finance" />
    </div>
  );
}
