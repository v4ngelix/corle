import { el } from './dom'
import './toast.css'

export type ToastKind = 'info' | 'ok' | 'error'

const AUTO_DISMISS_MS: Partial<Record<ToastKind, number>> = { ok: 4000, error: 8000 }

export interface Toast {
  dismiss: () => void
}

let region: HTMLElement | undefined

function toastRegion(): HTMLElement {
  region ??= document.body.appendChild(el('div', 'toast-region'))
  return region
}

export function showToast(text: string, kind: ToastKind = 'ok'): Toast {
  const toast = el('div', `toast toast-${kind}`, text)
  toast.setAttribute('role', kind === 'error' ? 'alert' : 'status')

  const close = el('button', 'toast-close', '×')
  close.type = 'button'
  close.setAttribute('aria-label', 'Sulge')
  toast.append(close)

  let timer: ReturnType<typeof setTimeout> | undefined
  const dismiss = () => {
    clearTimeout(timer)
    toast.remove()
  }
  close.addEventListener('click', dismiss)
  const duration = AUTO_DISMISS_MS[kind]
  if (duration) timer = setTimeout(dismiss, duration)

  toastRegion().append(toast)
  return { dismiss }
}
