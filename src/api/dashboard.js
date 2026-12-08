import request from './request'

export const getUserInfo = () => request.get('/user/info')
export const getSubscribe = () => request.get('/user/getSubscribe')
export const getNotices = () => request.get('/user/notice/fetch')
export const getUserStats = () => request.get('/user/getStat')
export const getUserConfig = () => request.get('/user/comm/config')
export const setNextPeriod = () => request.post('/user/newPeriod')
