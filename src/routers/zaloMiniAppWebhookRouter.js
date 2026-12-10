import { createHash, timingSafeEqual } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { getZaloMiniAppId } from "../config/zaloMiniApp.js";
import { validateBody } from "../middlewares/validateRequest.js";
import { HttpError } from "../utils/httpError.js";

const eventSchema = z.looseObject({
  appId: z.string().regex(/^\d{1,100}$/),
  event: z.string().min(1).max(100),
});
const revokeConsentSchema = z.strictObject({
  ...eventSchema.shape,
  event: z.literal("user.revoke.consent"),
  userId: z.string().regex(/^\d{1,100}$/),
  timestamp: z.number().int().min(1_000_000_000_000).max(9_999_999_999_999),
});

export default function zaloMiniAppWebhookRouter(config, profiles) {
  const router = Router();
  router.post("/", validateBody(eventSchema), async (req, res) => {
    const appId = getZaloMiniAppId(config);
    const apiKey = config.get("ZALO_MINI_APP_API_KEY");
    if (!apiKey)
      throw new HttpError(503, "Webhook Zalo Mini App chưa được cấu hình.");

    const signature = req.get("X-ZEvent-Signature") ?? "";
    if (!/^[a-f0-9]{64}$/i.test(signature))
      throw new HttpError(401, "Chữ ký webhook không hợp lệ.");

    const body = req.body;
    const content = Object.keys(body)
      .sort()
      .map((key) =>
        typeof body[key] === "object"
          ? JSON.stringify(body[key])
          : String(body[key]),
      )
      .join("");
    const expected = createHash("sha256")
      .update(content + apiKey)
      .digest();
    if (!timingSafeEqual(expected, Buffer.from(signature, "hex")))
      throw new HttpError(401, "Chữ ký webhook không hợp lệ.");
    if (body.appId !== appId)
      throw new HttpError(403, "Mini App ID không khớp.");

    if (body.event === "user.revoke.consent") {
      const { userId, timestamp } = revokeConsentSchema.parse(body);
      await profiles.revokeConsent(appId, userId, timestamp);
    }
    res.json({ success: true });
  });
  return router;
}
