import request from './request'
export const fetchOrderList = () => request.get('/user/order/fetch')
export const cancelOrder = (tradeNo) => request.post('/user/order/cancel', { trade_no: tradeNo })
export const getOrderDetail = (tradeNo) => request.get('/user/order/detail', { params: { trade_no: tradeNo } })
export const getPaymentMethods = () => request.get('/user/order/getPaymentMethod')
export const checkOrderStatus = (tradeNo) => request.get('/user/order/check', { params: { trade_no: tradeNo } })
export const checkoutOrder = (tradeNo, methodId) => request.post('/user/order/checkout', { trade_no: tradeNo, method: methodId })
