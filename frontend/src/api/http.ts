import axios, { AxiosError } from 'axios'
import { ApiError } from './types'

/** 标准 Axios 实例：会话 Cookie + CSRF 头，错误统一转换为 ApiError */
export const http = axios.create({
  baseURL: import.meta.env.VITE_API_BASE || '/_api',
  withCredentials: true,
  timeout: 30_000,
})

let csrfToken = ''
export function setCsrf(token: string) {
  csrfToken = token
}

http.interceptors.request.use((config) => {
  if (csrfToken && config.method && config.method.toLowerCase() !== 'get') {
    config.headers.set('X-CSRF-Token', csrfToken)
  }
  return config
})

type Listener = () => void
const unauthorizedListeners = new Set<Listener>()
export function onUnauthorized(fn: Listener) {
  unauthorizedListeners.add(fn)
  return () => unauthorizedListeners.delete(fn)
}

http.interceptors.response.use(
  (r) => r,
  (err: AxiosError<{ error?: string }>) => {
    if (axios.isCancel(err)) return Promise.reject(new ApiError(0, '已取消'))
    const status = err.response?.status ?? 0
    const message = err.response?.data?.error || (status ? `请求失败（${status}）` : '网络连接失败，请检查网络')
    if (status === 401 && !err.config?.url?.endsWith('/login')) unauthorizedListeners.forEach((fn) => fn())
    return Promise.reject(new ApiError(status, message))
  },
)
