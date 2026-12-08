import request from './request'
export const getInviteData = () => request.get('/user/invite/fetch')
export const getInviteDetails = (current = 1, pageSize = 20) => request.get('/user/invite/details', { params: { current, page_size: pageSize } })
export const getCommissionConfig = () => request.get('/user/comm/config')
export const generateInviteCode = () => request.get('/user/invite/save')
export const transferCommission = (amount) => request.post('/user/transfer', { transfer_amount: Math.round(Number(amount) * 100) })
export const withdrawCommission = (amount, account, method) => request.post('/user/ticket/withdraw', { withdraw_amount: amount, withdraw_account: account, withdraw_method: method })
