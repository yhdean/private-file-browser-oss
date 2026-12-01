import { reactive } from 'vue'
import { api, type PreviewSettings, type Session, type Storage } from '@/api'

/** 全局响应式状态：会话、存储用量、预览设置 */
export const state = reactive({
  session: null as Session | null,
  storage: { used: 0, total: 0 } as Storage,
  settings: null as PreviewSettings | null,
  supported: [] as string[],
})

export async function loadSession(force = false) {
  if (!state.session || force) state.session = await api.session()
  return state.session
}

export async function loadSettings(force = false) {
  if (!state.settings || force) {
    const r = await api.getSettings()
    state.settings = r.settings
    state.supported = r.supported
  }
  return state.settings
}

export async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    const ok = document.execCommand('copy')
    ta.remove()
    return ok
  }
}
