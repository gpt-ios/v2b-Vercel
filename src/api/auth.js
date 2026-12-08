import request from './request'

export const login = (data) => request.post('/passport/auth/login', data)
export const register = (data) => request.post('/passport/auth/register', data)
export const resetPassword = (data) => request.post('/passport/auth/forget', data)
export const sendEmailVerify = (data) => request.post('/passport/comm/sendEmailVerify', data)
export const getWebsiteConfig = () => request.get('/guest/comm/config')
export const getUserInfo = () => request.get('/user/info')
export const checkUserLoginStatus = () => request.get('/user/checkLogin')
export const tokenLogin = (verify, redirect) => request.get('/passport/auth/token2Login', { params: { verify, redirect } })
export function logout() {
  localStorage.removeItem('auth_data')
  localStorage.removeItem('token')
  localStorage.removeItem('userInfo')
}
