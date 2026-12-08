import { z } from "zod";

export const desktopSignInTokenResponseSchema = z.object({
  token: z.string().min(1),
});

export type DesktopSignInTokenResponse = z.infer<
  typeof desktopSignInTokenResponseSchema
>;
