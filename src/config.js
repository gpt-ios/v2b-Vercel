const env = import.meta.env

function envBoolean(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  return String(value).toLowerCase() === 'true' || value === '1'
}

const allowedModes = ['always', 'low', 'depleted']
const rawThreshold = Number(env.VITE_LOW_TRAFFIC_THRESHOLD)

export const appConfig = {
  siteName: env.VITE_SITE_NAME || 'EZ THEME',
  showLogo: envBoolean(env.VITE_SHOW_LOGO, true),
  defaultLanguage: env.VITE_DEFAULT_LANGUAGE === 'en-US' ? 'en-US' : 'zh-CN',
  defaultTheme: env.VITE_DEFAULT_THEME === 'dark' ? 'dark' : 'light',
  enableResetTraffic: envBoolean(env.VITE_ENABLE_RESET_TRAFFIC, true),
  resetTrafficDisplayMode: allowedModes.includes(env.VITE_RESET_TRAFFIC_DISPLAY_MODE)
    ? env.VITE_RESET_TRAFFIC_DISPLAY_MODE
    : 'low',
  lowTrafficThreshold: Number.isFinite(rawThreshold)
    ? Math.min(100, Math.max(1, rawThreshold))
    : 10,
  showGiftCardRedeem: envBoolean(env.VITE_SHOW_GIFT_CARD_REDEEM, false),
}
