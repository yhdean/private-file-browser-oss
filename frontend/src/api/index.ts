import type { FileApi } from './types'
import { realApi } from './real'
import { mockApi } from './mock'

/** VITE_USE_MOCK=true 时使用本地响应式 Mock，否则请求真实后端 */
export const api: FileApi = import.meta.env.VITE_USE_MOCK === 'true' ? mockApi : realApi
export * from './types'
