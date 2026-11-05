import { reactive } from 'vue'
export const toasts = reactive([])
export function toast(msg, type = 'ok') {
  const t = { id: Date.now() + Math.random(), msg, type }
  toasts.push(t); setTimeout(() => toasts.splice(toasts.indexOf(t), 1), 4200)
}
