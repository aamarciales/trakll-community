import { Hono } from "hono";
import { requireAuth, type AuthVars } from "../../middleware/auth";
import integrations from "./integrations";
import contacts from "./contacts";
import splits from "./splits";
import connections from "./connections";
import sharedCommitments from "./shared-commitments";
import categories from "./categories";
import settings from "./settings";
import transactions from "./transactions";
import debts from "./debts";
import goals from "./goals";
import invoices from "./invoices";
import invoiceItems from "./invoice-items";
import tithePayments from "./tithe-payments";
import titheCommitments from "./tithe-commitments";
import files from "./files";
import fxRate from "./fx-rate";
import accounts from "./accounts";
import statementImports from "./statement-imports";
import reconciliation from "./reconciliation";

/**
 * Finance ("Patrimonio") API — mounted at /api/finance/*.
 * Integrations use a shared secret and bypass Clerk auth.
 */
const finance = new Hono<{ Bindings: Env; Variables: AuthVars }>();

finance.route("/integrations", integrations);

finance.use("*", async (c, next) => {
  if (c.req.path.startsWith("/integrations")) {
    return next();
  }
  return requireAuth(c, next);
});

finance.route("/categories", categories);
finance.route("/contacts", contacts);
finance.route("/splits", splits);
finance.route("/connections", connections);
finance.route("/shared-commitments", sharedCommitments);
finance.route("/settings", settings);
finance.route("/transactions", transactions);
finance.route("/debts", debts);
finance.route("/goals", goals);
finance.route("/invoices", invoices);
finance.route("/invoice-items", invoiceItems);
finance.route("/tithe-payments", tithePayments);
finance.route("/tithe-commitments", titheCommitments);
finance.route("/files", files);
finance.route("/fx-rate", fxRate);
finance.route("/accounts", accounts);
finance.route("/statement-imports", statementImports);
finance.route("/reconciliation", reconciliation);

export default finance;
