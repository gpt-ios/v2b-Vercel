import request from './request'
export const fetchServerNodes = () => request.get('/user/server/fetch')
