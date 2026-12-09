import request from './request'

export const fetchKnowledge = (params = {}) => request.get('/user/knowledge/fetch', { params })
export const fetchKnowledgeDetail = (id) => request.get('/user/knowledge/fetch', { params: { id } })
