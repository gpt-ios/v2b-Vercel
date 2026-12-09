import axios from 'axios'
import { appConfig } from '@/config'

const request = axios.create({
  baseURL: appConfig.apiBaseUrl,
  timeout: 30000,
  headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
})

request.interceptors.request.use((config) => {
  const authData = localStorage.getItem('auth_data') || localStorage.getItem('token')
  if (authData) config.headers.Authorization = authData

  // XBoard, V2Board and XiaoV2Board share the Laravel form-urlencoded
  // request format used by the existing user API modules.
  if (
    config.method?.toLowerCase() === 'post'
    && config.data
    && typeof FormData !== 'undefined'
    && !(config.data instanceof FormData)
  ) {
    config.data = new URLSearchParams(
      Object.entries(config.data).reduce((result, [key, value]) => {
        if (value !== undefined && value !== null) {
          result[key] = Array.isArray(value) ? value.join(',') : String(value)
        }
        return result
      }, {}),
    )
    config.headers['Content-Type'] = 'application/x-www-form-urlencoded'
  }

  return config
})

function isAuthenticationExpired(payload) {
  const message = String(payload?.message || payload?.msg || '')
  return payload?.code === 401
    || payload?.status === 401
    || ['未登录或登陆已过期', '未登录或登录已过期', 'Unauthenticated.'].includes(message)
}

function clearAuthentication() {
  localStorage.removeItem('auth_data')
  localStorage.removeItem('token')
  localStorage.removeItem('userInfo')
}

request.interceptors.response.use(
  (response) => {
    const payload = response.data
    if (isAuthenticationExpired(payload)) {
      clearAuthentication()
      if (window.location.pathname !== '/login') window.location.href = '/login'
      return Promise.reject(new Error(payload?.message || payload?.msg || 'Authentication expired'))
    }
    return payload
  },
  (error) => {
    if (error.response?.status === 401 || isAuthenticationExpired(error.response?.data)) {
      clearAuthentication()
      if (window.location.pathname !== '/login') window.location.href = '/login'
    }
    return Promise.reject(error.response?.data || error)
  },
)

export default request
