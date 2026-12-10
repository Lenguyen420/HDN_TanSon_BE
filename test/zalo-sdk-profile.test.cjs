const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash, randomBytes } = require("node:crypto");
const { MongoMemoryServer } = require("mongodb-memory-server");
let mongo, runtime, app, server, base;
const sample = {
  zaloUserId: "123456789",
  name: "Tên từ SDK",
  avatar: "https://example.com/avatar.jpg",
};
const miniAppId = "629753398902689039";
const webhookKey = randomBytes(32).toString("hex");
const save = (body) =>
  fetch(base + "/public/zalo-profiles", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const deviceRequest = (method, body, token) =>
  fetch(base + "/public/zalo-profiles/me", {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify(body),
  });
test.before(async () => {
  mongo = await MongoMemoryServer.create();
  process.env.MONGODB_URI = mongo.getUri("zalo_sdk_profile_isolated_test");
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  process.env.ADMIN_USERNAME = "";
  process.env.ADMIN_PASSWORD = "";
  process.env.ZALO_MINI_APP_ID = miniAppId;
  process.env.ZALO_MINI_APP_API_KEY = webhookKey;
  runtime = await import("../src/main.js");
});
test.beforeEach(async () => {
  app = await runtime.createApp();
  server = await runtime.listen(app, 0, "127.0.0.1");
  base = "http://127.0.0.1:" + server.address().port + "/api/v1";
  app.locals.services.memberAccess.transport = () => {
    throw Error("Must not verify SDK profile with Zalo");
  };
});
test.afterEach(async () => {
  if (app) await runtime.closeApp(app, server);
});
test.after(async () => {
  if (mongo) await mongo.stop();
});

test("SDK name/avatar persist in MongoDB without token verification, never in verified users or members", async () => {
  const response = await save(sample);
  assert.equal(response.status, 200);
  const { data } = await response.json();
  assert.equal(data.verificationStatus, "unverified");
  assert.equal(data.linked, false);
  assert.equal(data.member, null);
  assert.deepEqual(data.user, {
    id: sample.zaloUserId,
    name: sample.name,
    avatar: sample.avatar,
    phone: null,
  });
  const record = await app.locals.db
    .collection("zalo_sdk_profiles")
    .findOne({ _id: sample.zaloUserId });
  assert.equal(record.name, sample.name);
  assert.equal(record.source, "mini-app-sdk");
  assert.equal(record.verificationStatus, "unverified");
  assert.ok(record.consentReportedAt instanceof Date);
  assert.equal(await app.locals.models.zaloUsers.countDocuments(), 0);
  assert.equal(await app.locals.models.members.countDocuments(), 0);
  assert.equal((await fetch(base + "/member/identity")).status, 401);
  assert.equal((await fetch(base + "/auth/me")).status, 401);
  assert.equal((await fetch(base + "/public/zalo-profiles")).status, 404);
});

test("repeat consent updates the unverified profile without overwriting a verified user", async () => {
  await app.locals.models.zaloUsers.create({
    _id: sample.zaloUserId,
    name: "Verified name",
  });
  const response = await save({ ...sample, name: "Tên SDK mới", avatar: "" });
  assert.equal(response.status, 200);
  assert.equal(await app.locals.models.zaloSdkProfiles.countDocuments(), 1);
  assert.equal(
    (await app.locals.models.zaloSdkProfiles.findById(sample.zaloUserId).lean())
      .name,
    "Tên SDK mới",
  );
  assert.equal(
    (await app.locals.models.zaloUsers.findById(sample.zaloUserId).lean()).name,
    "Verified name",
  );
});

test("client cannot submit verified status, privileges, phone claims or unsafe image URLs", async () => {
  for (const payload of [
    { ...sample, miniAppId: "123" },
    { ...sample, verificationStatus: "verified" },
    { ...sample, linked: true },
    { ...sample, phone: "0900000001" },
    { ...sample, avatar: "javascript:alert(1)" },
    { ...sample, zaloUserId: { $ne: null } },
    { ...sample, name: " " },
  ])
    assert.equal((await save(payload)).status, 400);
});

test("private device profile keeps partial edits across consent syncs", async () => {
  const token = randomBytes(32).toString("hex");
  const otherToken = randomBytes(32).toString("hex");
  const id = { zaloUserId: sample.zaloUserId };
  assert.equal((await deviceRequest("POST", sample, token)).status, 200);
  assert.equal(
    (await deviceRequest("PATCH", { ...id, name: "Tên riêng" })).status,
    401,
  );
  assert.equal(
    (await deviceRequest("PATCH", { ...id, name: "Tên riêng" }, otherToken))
      .status,
    404,
  );
  assert.equal(
    (
      await deviceRequest(
        "PATCH",
        { ...id, avatar: "data:image/jpeg;base64,SGVsbG8=" },
        token,
      )
    ).status,
    400,
  );
  const renamed = await deviceRequest(
    "PATCH",
    { ...id, name: " Tên riêng " },
    token,
  );
  assert.equal(renamed.status, 200);
  assert.equal((await renamed.json()).data.user.avatar, sample.avatar);

  const avatar =
    "data:image/jpeg;base64," +
    Buffer.from("ffd8ffe000104a46494600010100000100010000ffd9", "hex").toString(
      "base64",
    );
  const changed = await deviceRequest("PATCH", { ...id, avatar }, token);
  assert.equal(changed.status, 200);
  assert.equal((await changed.json()).data.user.name, "Tên riêng");

  await save({ ...sample, miniAppId, name: "Tên SDK từ bản cũ" });
  const resumed = await deviceRequest(
    "POST",
    { ...sample, name: "Tên mới từ Zalo", avatar: "" },
    token,
  );
  const { data } = await resumed.json();
  assert.equal(data.user.name, "Tên riêng");
  assert.equal(data.user.avatar, avatar);
  assert.equal(data.sdkAvatar, "");
  assert.equal(data.linked, false);
  const differentDevice = await deviceRequest("POST", sample, otherToken);
  assert.equal((await differentDevice.json()).data.user.name, sample.name);
});

test("the Tân Sơn device profile can be saved and edited without a deployed Mini App ID", async (t) => {
  const originalAppId = process.env.ZALO_MINI_APP_ID;
  t.after(() => {
    process.env.ZALO_MINI_APP_ID = originalAppId;
  });
  delete process.env.ZALO_MINI_APP_ID;

  const token = randomBytes(32).toString("hex");
  const saved = await deviceRequest("POST", sample, token);
  assert.equal(saved.status, 200);
  assert.equal((await saved.json()).data.user.name, sample.name);

  process.env.ZALO_MINI_APP_ID = "invalid";
  const changed = await deviceRequest(
    "PATCH",
    { zaloUserId: sample.zaloUserId, name: "Tên đã chỉnh" },
    token,
  );
  assert.equal(changed.status, 200);
  assert.equal((await changed.json()).data.user.name, "Tên đã chỉnh");

  process.env.ZALO_MINI_APP_ID = " 123 ";
  const anotherApp = await deviceRequest("POST", sample, token);
  assert.equal(anotherApp.status, 200);
  assert.equal((await anotherApp.json()).data.user.name, sample.name);
});

test("signed Mini App consent revocation clears only the matching SDK profile", async (t) => {
  const profiles = app.locals.models.zaloSdkProfiles;
  const legacy = { ...sample, zaloUserId: "813234567890123456" };
  const profileKey = miniAppId + ":" + legacy.zaloUserId;
  assert.equal((await save(legacy)).status, 200);
  await app.locals.models.zaloUsers.create({
    _id: legacy.zaloUserId,
    name: "Verified name",
  });
  const response = await save({ ...legacy, miniAppId });
  assert.equal(response.status, 200);
  assert.equal((await response.json()).data.user.id, legacy.zaloUserId);
  const saved = await profiles.findById(profileKey).lean();
  assert.ok(saved);
  const deviceToken = randomBytes(32).toString("hex");
  assert.equal((await deviceRequest("POST", legacy, deviceToken)).status, 200);
  const deviceKey =
    profileKey + ":" + createHash("sha256").update(deviceToken).digest("hex");
  const deviceProfile = await profiles.findById(deviceKey).lean();
  const originalAppId = process.env.ZALO_MINI_APP_ID;
  t.after(() => {
    process.env.ZALO_MINI_APP_ID = originalAppId;
  });
  delete process.env.ZALO_MINI_APP_ID;

  const event = {
    event: "user.revoke.consent",
    userId: legacy.zaloUserId,
    appId: miniAppId,
    timestamp: deviceProfile.consentReportedAt.getTime(),
  };
  const signature = (body) =>
    createHash("sha256")
      .update(
        body.appId + body.event + body.timestamp + body.userId + webhookKey,
      )
      .digest("hex");
  const send = (body, signed = signature(body)) =>
    fetch(base + "/webhooks/zalo-mini-app", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(signed ? { "X-ZEvent-Signature": signed } : {}),
      },
      body: JSON.stringify(body),
    });

  assert.equal((await send(event, "")).status, 401);
  assert.equal((await send(event, "0".repeat(64))).status, 401);
  assert.equal((await send({ ...event, appId: "123" })).status, 403);
  assert.equal(
    (await send({ ...event, timestamp: saved.consentReportedAt.getTime() - 1 }))
      .status,
    200,
  );
  assert.ok(await profiles.exists({ _id: profileKey }));

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const result = await send(event);
    assert.equal(result.status, 200);
    assert.deepEqual(await result.json(), { success: true });
  }
  assert.equal(await profiles.exists({ _id: profileKey }), null);
  assert.equal(await profiles.exists({ _id: deviceKey }), null);
  assert.equal(
    (
      await deviceRequest(
        "PATCH",
        { zaloUserId: legacy.zaloUserId, name: "Đã rút quyền" },
        deviceToken,
      )
    ).status,
    404,
  );
  assert.ok(await profiles.exists({ _id: legacy.zaloUserId }));
  assert.ok(
    await app.locals.models.zaloUsers.exists({ _id: legacy.zaloUserId }),
  );
});
