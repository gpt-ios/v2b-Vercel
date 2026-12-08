import request from './request'
export const getUserConfig = () => request.get('/user/comm/config')
export const createOrderDeposit = (amount) => request.post('/user/order/save', { period: 'deposit', deposit_amount: amount, plan_id: 0 })
