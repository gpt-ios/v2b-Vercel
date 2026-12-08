import axios from 'axios'

const request = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 30000,
  headers: { 'Content-Type': 'application/json' },
})

request.interceptors.request.use((config) => {
  const authData = localStorage.getItem('auth_data')
  if (authData) config.headers.Authorization = authData

  // XiaoV2Board accepts form-urlencoded POST payloads.
  if (config.method?.toLowerCase() === 'post' && config.data && !(config.data instanceof FormData)) {
    config.data = new URLSearchParams(
      Object.entries(config.data).reduce((result, [key, value]) => {
        if (value !== undefined && value !== null) result[key] = String(value)
        return result
      }, {}),
    )
    config.headers['Content-Type'] = 'application/x-www-form-urlencoded'
  }
  return config
})

request.interceptors.response.use(
  (response) => {
    const payload = response.data
    if (payload?.message === '未登录或登陆已过期') {
      localStorage.removeItem('auth_data')
      localStorage.removeItem('token')
      if (window.location.pathname !== '/login') window.location.href = '/login'
      return Promise.reject(new Error(payload.message))
    }
    return payload
  },
  (error) => Promise.reject(error.response?.data || error),
)

export default request
