const defaultMiniAppId = "629753398902689039";

export function getZaloMiniAppId(config) {
  const configured = config.get("ZALO_MINI_APP_ID")?.trim();
  return /^\d{1,100}$/.test(configured || "") ? configured : defaultMiniAppId;
}
