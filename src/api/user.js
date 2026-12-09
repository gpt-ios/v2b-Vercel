import request from './request'
import { appConfig } from '@/config'
export const getUserInfo = () => request.get('/user/info')
export const getIpLocationInfo = () => request.get('https://ipwho.is/')
export const redeemGiftCard = (giftcard) => {
  if (appConfig.panelType === 'v2board') {
    return Promise.reject(new Error('V2Board does not support gift card redemption'))
  }
  return appConfig.panelType === 'xboard'
    ? request.post('/user/gift-card/redeem', { code: giftcard })
    : request.post('/user/redeemgiftcard', { giftcard })
}
export const changePassword = (data) => request.post('/user/changePassword', data)
export const resetSecurity = () => request.get('/user/resetSecurity')
export const updateRemindSettings = (data) => request.post('/user/update', data)
export const getActiveSession = () => request.get('/user/getActiveSession')
export const getCommConfig = () => request.get('/user/comm/config')
export const getTelegramBotInfo = () => request.get('/user/telegram/getBotInfo')
export const getUserSubscribe = () => request.get('/user/getSubscribe')
