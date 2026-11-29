export type ToastKind = 'info' | 'ok' | 'error'

const DURATION_MS: Record<ToastKind, number> = { info: 0, ok: 4000, error: 8000 }

export interface Toast {
  dismiss: () => void
}

let region: HTMLElement | undefined

function toastRegion(): HTMLElement {
  if (!region) {
    region = document.createElement('div')
    region.className = 'toast-region'
    document.body.append(region)
  }
  return region
}

export function showToast(text: string, kind: ToastKind = 'ok'): Toast {
  const toast = document.createElement('div')
  toast.className = `toast toast-${kind}`
  toast.setAttribute('role', kind === 'error' ? 'alert' : 'status')
  toast.textContent = text

  const close = document.createElement('button')
  close.type = 'button'
  close.className = 'toast-close'
  close.setAttribute('aria-label', 'Sulge')
  close.textContent = '×'
  toast.append(close)

  let timer: ReturnType<typeof setTimeout> | undefined
  const dismiss = () => {
    clearTimeout(timer)
    toast.remove()
  }
  close.addEventListener('click', dismiss)
  if (DURATION_MS[kind]) timer = setTimeout(dismiss, DURATION_MS[kind])

  toastRegion().append(toast)
  return { dismiss }
}
