export function formatSize(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return '—'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let n = bytes
  let i = 0
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024
    i++
  }
  return i === 0 ? `${n} B` : `${n.toFixed(1)} ${units[i]}`
}

/** 存储容量展示：2.4 GB / 10 GB（整数不带小数） */
export function formatCapacity(bytes: number): string {
  const s = formatSize(bytes)
  return s.replace(/\.0 /, ' ')
}

const pad = (n: number) => String(n).padStart(2, '0')

export function formatDate(sec: number | null | undefined): string {
  if (!sec) return '—'
  const d = new Date(sec * 1000)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatDuration(ms: number): string {
  const total = Math.floor(ms / 1000)
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return `${pad(h)}:${pad(m)}:${pad(s)}`
}

export type ExpiryTone = 'green' | 'amber' | 'orange' | 'gray'

/** 分享有效期标签：永久有效 / N 天后失效 / 明天 23:59 失效 / 已过期 */
export function expiryLabel(expires: number, nowSec = Date.now() / 1000): { text: string; tone: ExpiryTone } {
  if (expires === -1) return { text: '永久有效', tone: 'green' }
  if (expires <= nowSec) return { text: '已过期', tone: 'gray' }
  const d = new Date(expires * 1000)
  const today = new Date(nowSec * 1000)
  today.setHours(0, 0, 0, 0)
  const dayDiff = Math.round((new Date(d).setHours(0, 0, 0, 0) - today.getTime()) / 86400000)
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (dayDiff === 0) return { text: `今天 ${hm} 失效`, tone: 'orange' }
  if (dayDiff === 1) return { text: `明天 ${hm} 失效`, tone: 'orange' }
  return { text: `${Math.ceil((expires - nowSec) / 86400)} 天后失效`, tone: 'amber' }
}

export const HTTP_STATUS_TEXT: Record<number, string> = {
  0: '连接中断',
  200: 'OK',
  201: 'Created',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  413: 'Payload Too Large',
  415: 'Unsupported Media Type',
  429: 'Too Many Requests',
  500: 'Internal Server Error',
  502: 'Bad Gateway',
  504: 'Gateway Timeout',
}
