const env = import.meta.env

function envBoolean(value, fallback) {
  if (value === undefined || value === null || value === '') return fallback
  return String(value).toLowerCase() === 'true' || value === '1'
}

function normalizePanelType(value) {
  const panel = String(value || 'xiaov2board').trim().toLowerCase()
  return ['xboard', 'v2board', 'xiaov2board'].includes(panel) ? panel : 'xiaov2board'
}

function normalizeApiBaseUrl(value, version = 'v1') {
  const baseUrl = String(value || '').trim().replace(/\/+$/, '')
  if (!baseUrl) return `/api/${version}`
  if (/\/api\/v[12]$/i.test(baseUrl)) return baseUrl
  return `${baseUrl}/api/${version}`
}

const allowedModes = ['always', 'low', 'depleted']
const rawThreshold = Number(env.VITE_LOW_TRAFFIC_THRESHOLD)
const apiVersion = env.VITE_API_VERSION === 'v2' ? 'v2' : 'v1'

export const appConfig = {
  siteName: env.VITE_SITE_NAME || 'EZ THEME',
  showLogo: envBoolean(env.VITE_SHOW_LOGO, true),
  defaultLanguage: env.VITE_DEFAULT_LANGUAGE === 'en-US' ? 'en-US' : 'zh-CN',
  defaultTheme: env.VITE_DEFAULT_THEME === 'dark' ? 'dark' : 'light',
  panelType: normalizePanelType(env.VITE_PANEL_TYPE),
  apiVersion,
  apiBaseUrl: normalizeApiBaseUrl(env.VITE_API_BASE_URL, apiVersion),
  enableResetTraffic: envBoolean(env.VITE_ENABLE_RESET_TRAFFIC, true),
  resetTrafficDisplayMode: allowedModes.includes(env.VITE_RESET_TRAFFIC_DISPLAY_MODE)
    ? env.VITE_RESET_TRAFFIC_DISPLAY_MODE
    : 'low',
  lowTrafficThreshold: Number.isFinite(rawThreshold)
    ? Math.min(100, Math.max(1, rawThreshold))
    : 10,
  showGiftCardRedeem: normalizePanelType(env.VITE_PANEL_TYPE) !== 'v2board'
    && envBoolean(env.VITE_SHOW_GIFT_CARD_REDEEM, false),
}
