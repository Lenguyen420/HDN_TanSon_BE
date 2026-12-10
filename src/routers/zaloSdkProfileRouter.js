import { Router } from "express";
import { z } from "zod";
import { getZaloMiniAppId } from "../config/zaloMiniApp.js";
import { idSchema } from "../dto/member.dto.js";
import { selfProfileSchema } from "../dto/registration.dto.js";
import { createRateLimiter } from "../middlewares/rateLimit.js";
import { validateBody } from "../middlewares/validateRequest.js";
import { BadRequestError, UnauthorizedError } from "../utils/httpError.js";

const schema = z.strictObject({
  miniAppId: z
    .string()
    .regex(/^\d{1,100}$/)
    .optional(),
  zaloUserId: z.string().regex(/^\d{1,100}$/),
  name: z.string().trim().min(1).max(150),
  avatar: z.union([
    z.literal(""),
    z
      .string()
      .max(2048)
      .url()
      .refine((value) => {
        const url = new URL(value);
        return (
          ["http:", "https:"].includes(url.protocol) &&
          !url.username &&
          !url.password
        );
      }),
  ]),
});

const customAvatar = z
  .string()
  .max(200000)
  .refine((value) => {
    const match = /^data:image\/jpeg;base64,([A-Za-z0-9+/]+={0,2})$/.exec(
      value,
    );
    if (!match) return false;
    const bytes = Buffer.from(match[1], "base64");
    return (
      bytes.length >= 12 &&
      bytes.subarray(0, 3).equals(Buffer.from("ffd8ff", "hex")) &&
      bytes.subarray(-2).equals(Buffer.from("ffd9", "hex")) &&
      bytes.toString("base64") === match[1]
    );
  }, "Ảnh đại diện JPG không hợp lệ hoặc quá lớn.");

const deviceProfile = schema.omit({ miniAppId: true });
const profileChanges = z
  .strictObject({
    zaloUserId: schema.shape.zaloUserId,
    name: schema.shape.name.optional(),
    avatar: customAvatar.optional(),
    memberRegistration: z
      .strictObject({
        id: idSchema,
        tokens: selfProfileSchema.shape.tokens,
      })
      .optional(),
  })
  .refine(({ name, avatar }) => name !== undefined || avatar !== undefined, {
    message: "Vui lòng cập nhật tên hoặc ảnh đại diện.",
  })
  .refine(
    ({ memberRegistration, avatar }) =>
      !memberRegistration || avatar !== undefined,
    {
      message: "Vui lòng chọn ảnh đại diện để đồng bộ với hồ sơ hội viên.",
    },
  );

export default function zaloSdkProfileRouter(services, config) {
  const router = Router();
  router.use(createRateLimiter(10));
  router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
  });
  router.post("/", validateBody(schema), async (req, res) => {
    if (req.body.miniAppId && req.body.miniAppId !== getZaloMiniAppId(config))
      throw new BadRequestError("Mini App ID không khớp.");
    res.json({ data: await services.zaloSdkProfiles.save(req.body) });
  });
  router.use("/me", (req, res, next) => {
    const match = /^Bearer ([a-f0-9]{64})$/.exec(
      req.get("Authorization") || "",
    );
    if (!match) throw new UnauthorizedError("Thiếu mã hồ sơ của thiết bị.");
    res.locals.miniAppId = getZaloMiniAppId(config);
    res.locals.deviceToken = match[1];
    next();
  });
  router.post("/me", validateBody(deviceProfile), async (req, res) => {
    res.json({
      data: await services.zaloSdkProfiles.save(
        { ...req.body, miniAppId: res.locals.miniAppId },
        res.locals.deviceToken,
      ),
    });
  });
  router.patch("/me", validateBody(profileChanges), async (req, res) => {
    res.json({
      data: await services.zaloSdkProfiles.edit(
        { ...req.body, miniAppId: res.locals.miniAppId },
        res.locals.deviceToken,
      ),
    });
  });
  return router;
}
