import { el } from './dom'
import './toast.css'

export type ToastKind = 'info' | 'ok' | 'warning' | 'error'

const KINDS: Record<ToastKind, { role: 'status' | 'alert'; autoDismissMs?: number }> = {
  info: { role: 'status' },
  ok: { role: 'status', autoDismissMs: 4000 },
  warning: { role: 'alert', autoDismissMs: 8000 },
  error: { role: 'alert', autoDismissMs: 8000 },
}

export interface Toast {
  dismiss: () => void
}

let region: HTMLElement | undefined

function toastRegion(): HTMLElement {
  region ??= document.body.appendChild(el('div', 'toast-region'))
  return region
}

export function showToast(text: string, kind: ToastKind = 'ok'): Toast {
  const { role, autoDismissMs } = KINDS[kind]
  const toast = el('div', `toast toast-${kind}`, text)
  toast.setAttribute('role', role)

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
  if (autoDismissMs) timer = setTimeout(dismiss, autoDismissMs)

  toastRegion().append(toast)
  return { dismiss }
}
