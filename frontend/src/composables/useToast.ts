import { reactive } from 'vue'

export type ToastType = 'success' | 'error' | 'info'
export interface Toast { id: number; type: ToastType; text: string }

export const toasts = reactive<Toast[]>([])
let seq = 0

export function toast(text: string, type: ToastType = 'success', ms = 2600) {
  const id = ++seq
  toasts.push({ id, type, text })
  setTimeout(() => {
    const i = toasts.findIndex((t) => t.id === id)
    if (i >= 0) toasts.splice(i, 1)
  }, ms)
}
toast.error = (text: string) => toast(text, 'error', 4000)
toast.info = (text: string) => toast(text, 'info')
