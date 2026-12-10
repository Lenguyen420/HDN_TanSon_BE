import { createHash } from "node:crypto";
import { NotFoundError } from "../utils/httpError.js";

function profileKey(miniAppId, zaloUserId, deviceToken) {
  const key = miniAppId ? `${miniAppId}:${zaloUserId}` : zaloUserId;
  if (!deviceToken) return key;
  return `${key}:${createHash("sha256").update(deviceToken).digest("hex")}`;
}

function presentProfile(profile, zaloUserId, editable) {
  return {
    zaloUserId,
    verificationStatus: "unverified",
    linked: false,
    member: null,
    ...(editable ? { sdkAvatar: profile.avatar } : {}),
    user: {
      id: zaloUserId,
      name: profile.displayName ?? profile.name,
      avatar: profile.customAvatar ?? profile.avatar,
      phone: null,
    },
  };
}

export class ZaloSdkProfileService {
  constructor(profiles, registrationNotifications, imageStorage) {
    this.profiles = profiles;
    this.registrationNotifications = registrationNotifications;
    this.imageStorage = imageStorage;
  }
  async save({ miniAppId, zaloUserId, name, avatar }, deviceToken) {
    const _id = profileKey(miniAppId, zaloUserId, deviceToken);
    const update = { $set: { name, avatar, consentReportedAt: new Date() } };
    let profile;
    try {
      profile = await this.profiles
        .findOneAndUpdate({ _id }, update, {
          upsert: true,
          new: true,
          runValidators: true,
        })
        .lean();
    } catch (error) {
      if (error.code !== 11000) throw error;
      profile = await this.profiles
        .findOneAndUpdate({ _id }, update, {
          upsert: true,
          new: true,
          runValidators: true,
        })
        .lean();
    }
    return presentProfile(profile, zaloUserId, Boolean(deviceToken));
  }

  async edit(
    { miniAppId, zaloUserId, name, avatar, memberRegistration },
    deviceToken,
  ) {
    const _id = profileKey(miniAppId, zaloUserId, deviceToken);
    const changes = {
      ...(name === undefined ? {} : { displayName: name }),
      ...(avatar === undefined ? {} : { customAvatar: avatar }),
    };
    const editProfile = async (session) => {
      const profile = await this.profiles
        .findOneAndUpdate(
          { _id },
          { $set: changes },
          { new: true, runValidators: true, session },
        )
        .lean();
      if (!profile)
        throw new NotFoundError(
          "Chưa có hồ sơ trên thiết bị này. Vui lòng xác nhận lại thông tin Zalo.",
        );
      return presentProfile(profile, zaloUserId, true);
    };
    if (!memberRegistration) return editProfile();

    const prepared = await this.imageStorage.prepare(avatar, "members");
    try {
      return await this.profiles.db.transaction(async (session) => {
        const profile = await editProfile(session);
        const memberAvatar =
          await this.registrationNotifications.replaceMemberAvatar(
            memberRegistration,
            prepared.image,
            session,
          );
        return { ...profile, memberAvatar };
      });
    } catch (error) {
      await this.imageStorage.discard(prepared);
      throw error;
    }
  }

  async revokeConsent(miniAppId, zaloUserId, timestamp) {
    await this.profiles.deleteMany({
      _id: { $regex: `^${miniAppId}:${zaloUserId}(?::[a-f0-9]{64})?$` },
      consentReportedAt: { $lte: new Date(timestamp) },
    });
  }
}
