import type { ComponentProps } from "react";
import { useAuth } from "@clerk/react";
import {
  buildPatrimonioSuiteUrl,
  isNativeMode,
  patrimonioSuiteLinkProps,
} from "../lib/desktop-auth";
import { t } from "../lib/i18n";

type PatrimonioSuiteLinkProps = Omit<ComponentProps<"a">, "href"> & {
  href: string;
};

/** Same-window suite link; passes a short-lived Clerk ticket in native shells. */
export function PatrimonioSuiteLink({
  href,
  onClick,
  ...rest
}: PatrimonioSuiteLinkProps) {
  const { getToken } = useAuth();
  const suiteProps = patrimonioSuiteLinkProps(href);

  if (!isNativeMode()) {
    return <a href={href} onClick={onClick} {...rest} />;
  }

  return (
    <a
      {...suiteProps}
      {...rest}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        event.preventDefault();
        void (async () => {
          try {
            const bearer = await getToken();
            window.location.href = await buildPatrimonioSuiteUrl(href, bearer);
          } catch {
            window.alert(t.suite.patrimonioOpenError);
          }
        })();
      }}
    />
  );
}
