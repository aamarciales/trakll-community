// Worker bindings and secrets. Keep in sync with wrangler.jsonc and .dev.vars.
interface Env {
  OCR_UNLIMITED_USER_ID?: string;
  DB: D1Database;
  ASSETS: Fetcher;
  FILES?: R2Bucket;
  /** Optional Cloudflare Email Sending binding configured by the operator. */
  EMAIL?: SendEmail;
  CLERK_SECRET_KEY: string;
  CLERK_JWT_KEY?: string;
  /** When "true" (local .dev.vars only), accept x-dev-user instead of Clerk JWT. */
  DEV_AUTH_BYPASS?: string;
  ANTHROPIC_API_KEY?: string;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
  /** Public app origin for links in transactional email. */
  APP_BASE_URL?: string;
  /** From address for connection invites (domain must be onboarded on Email Sending). */
  INVITE_FROM_EMAIL?: string;
  INVITE_FROM_NAME?: string;
  /** Base URL of patrimonio API, e.g. https://your-app.pages.dev/api */
  PATRIMONIO_API_URL?: string;
  /** Shared secret; must match patrimonio TRAKLL_INTEGRATION_SECRET */
  PATRIMONIO_INTEGRATION_SECRET?: string;
  /** Clerk user id that receives synced trakll income transactions (finance) */
  TRAKLL_INTEGRATION_USER_ID?: string;
}

/** Minimal shape for Cloudflare Email Sending binding. */
interface SendEmail {
  send(message: {
    to: string;
    from: string | { email: string; name?: string };
    replyTo?: string | { email: string; name?: string };
    subject: string;
    html: string;
    text: string;
  }): Promise<{ messageId?: string }>;
}
