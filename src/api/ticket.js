import request from './request'
export const fetchTicketList = () => request.get('/user/ticket/fetch')
export const createTicket = (data) => request.post('/user/ticket/save', data)
export const getTicketDetail = (id) => request.get('/user/ticket/fetch', { params: { id } })
export const replyTicket = (id, message) => request.post('/user/ticket/reply', { id, message })
export const closeTicket = (id) => request.post('/user/ticket/close', { id })
