import request from './request'
import { appConfig } from '@/config'

export const login = (data) => request.post('/passport/auth/login', data)
export const register = (data) => request.post('/passport/auth/register', data)
export const resetPassword = (data) => request.post('/passport/auth/forget', data)

export const sendEmailVerify = (data) => {
  const requestData = { ...data }

  // XiaoV2Board 使用 isforget，其他面板保留 isForgetPassword。
  if (appConfig.panelType === 'xiaov2board' && typeof requestData.isForgetPassword !== 'undefined') {
    requestData.isforget = requestData.isForgetPassword ? 1 : 0
    delete requestData.isForgetPassword
  }

  return request.post('/passport/comm/sendEmailVerify', requestData)
}

export const getWebsiteConfig = () => request.get('/guest/comm/config')
export const getUserInfo = () => request.get('/user/info')
export const checkUserLoginStatus = () => request.get('/user/checkLogin')
export const tokenLogin = (verify, redirect) => request.get('/passport/auth/token2Login', { params: { verify, redirect } })

export function logout() {
  localStorage.removeItem('auth_data')
  localStorage.removeItem('token')
  localStorage.removeItem('userInfo')
}
