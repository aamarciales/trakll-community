const SHARED_EXPENSES_PATH = "/finance/shared";

export type ConnectionInviteEmailParams = {
  toEmail: string;
  inviterName: string;
  appBaseUrl: string;
};

export function buildConnectionInviteEmail(params: ConnectionInviteEmailParams) {
  const base = params.appBaseUrl.replace(/\/$/, "");
  const url = `${base}${SHARED_EXPENSES_PATH}`;
  const inviter = params.inviterName.trim() || "Alguien";

  const subject = `${inviter} te invitó a compartir gastos en trakll`;
  const text = [
    `${inviter} quiere conectar contigo en trakll Finance para compartir gastos y compromisos.`,
    "",
    `Entra con este correo (${params.toEmail}) para ver la invitación:`,
    url,
    "",
    "Si aún no tienes cuenta, crea una con el mismo correo al que llegó este mensaje.",
  ].join("\n");

  const html = `<!DOCTYPE html>
<html lang="es">
<body style="font-family: system-ui, -apple-system, sans-serif; line-height: 1.5; color: #1b1b1d; max-width: 520px;">
  <p><strong>${escapeHtml(inviter)}</strong> quiere conectar contigo en trakll Finance para compartir gastos y compromisos.</p>
  <p>
    <a href="${escapeHtml(url)}" style="display: inline-block; padding: 10px 16px; background: #1b1b1d; color: #fff; text-decoration: none; border-radius: 10px; font-weight: 600;">
      Ver invitación
    </a>
  </p>
  <p style="font-size: 14px; color: #6b6b70;">
    Entra con <strong>${escapeHtml(params.toEmail)}</strong>. Si aún no tienes cuenta, regístrate con ese mismo correo.
  </p>
  <p style="font-size: 12px; color: #a2a2a8;">trakll · ${escapeHtml(url)}</p>
</body>
</html>`;

  return { subject, text, html, url };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export type SendConnectionInviteResult =
  | { sent: true }
  | { sent: false; reason: string };

/** Best-effort transactional email; invite row is already persisted when this runs. */
export async function sendConnectionInviteEmail(
  env: Env,
  params: Omit<ConnectionInviteEmailParams, "appBaseUrl">,
): Promise<SendConnectionInviteResult> {
  if (!env.EMAIL) {
    return { sent: false, reason: "email_binding_missing" };
  }

  const appBaseUrl = env.APP_BASE_URL;
  const fromEmail = env.INVITE_FROM_EMAIL;
  if (!appBaseUrl || !fromEmail) return { sent: false, reason: "email_settings_missing" };
  const fromName = env.INVITE_FROM_NAME ?? "trakll";
  const { subject, text, html } = buildConnectionInviteEmail({
    ...params,
    appBaseUrl,
  });

  try {
    await env.EMAIL.send({
      to: params.toEmail,
      from: { email: fromEmail, name: fromName },
      replyTo: { email: fromEmail, name: fromName },
      subject,
      html,
      text,
    });
    return { sent: true };
  } catch (err) {
    console.error("[email] connection invite failed", err);
    return {
      sent: false,
      reason: err instanceof Error ? err.message : "send_failed",
    };
  }
}
