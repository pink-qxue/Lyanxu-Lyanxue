import { reactive } from 'vue'

export const toasts = reactive([])

let seq = 0

function push(message, type) {
  const id = ++seq
  toasts.push({ id, message, type })
  setTimeout(() => {
    const i = toasts.findIndex((t) => t.id === id)
    if (i >= 0) toasts.splice(i, 1)
  }, 2600)
}

export const toast = {
  success: (m) => push(m, 'success'),
  error: (m) => push(m, 'error'),
  info: (m) => push(m, ''),
}
