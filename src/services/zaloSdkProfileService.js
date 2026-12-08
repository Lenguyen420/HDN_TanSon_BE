export class ZaloSdkProfileService {
  constructor(profiles) {
    this.profiles = profiles;
  }
  async save({ miniAppId, zaloUserId, name, avatar }) {
    const _id = miniAppId ? `${miniAppId}:${zaloUserId}` : zaloUserId;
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
    return {
      zaloUserId,
      verificationStatus: "unverified",
      linked: false,
      member: null,
      user: {
        id: zaloUserId,
        name: profile.name,
        avatar: profile.avatar,
        phone: null,
      },
    };
  }

  async revokeConsent(miniAppId, zaloUserId, timestamp) {
    await this.profiles.deleteOne({
      _id: `${miniAppId}:${zaloUserId}`,
      consentReportedAt: { $lte: new Date(timestamp) },
    });
  }
}
