import { describe, expect, it } from "vitest";
import { buildConnectionInviteEmail } from "./connection-invite";

describe("buildConnectionInviteEmail", () => {
  it("includes inviter, recipient email, and shared expenses link", () => {
    const { subject, text, html, url } = buildConnectionInviteEmail({
      toEmail: "partner@example.com",
      inviterName: "Alex Rivera",
      appBaseUrl: "https://app.trakll.example",
    });

    expect(subject).toContain("Alex Rivera");
    expect(text).toContain("partner@example.com");
    expect(url).toBe("https://app.trakll.example/finance/shared");
    expect(html).toContain("https://app.trakll.example/finance/shared");
    expect(html).toContain("Alex Rivera");
  });

  it("escapes HTML in inviter name", () => {
    const { html } = buildConnectionInviteEmail({
      toEmail: "a@b.com",
      inviterName: "<script>alert(1)</script>",
      appBaseUrl: "https://app.trakll.example",
    });

    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });
});
