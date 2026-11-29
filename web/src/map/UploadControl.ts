import type { Map as MapLibreMap } from 'maplibre-gl'
import { isLoggedIn, type LayerFile, layerFileUrl, listLayerFiles, login, logout, uploadLayerFile } from '../api'
import { el, icon } from '../dom'
import downloadSvg from '../icons/download.svg?raw'
import drawingsSvg from '../icons/drawings.svg?raw'
import folderLockedSvg from '../icons/folder-locked.svg?raw'
import folderTransferSvg from '../icons/folder-transfer.svg?raw'
import uploadSvg from '../icons/upload.svg?raw'
import { showToast } from '../toast'
import { PopupControl } from './PopupControl'
import './UploadControl.css'

const LOCKED_ICON = icon(folderLockedSvg, 'map-button-icon')
const UNLOCKED_ICON = icon(folderTransferSvg, 'map-button-icon')
const DOWNLOAD_ICON = icon(downloadSvg, 'button-icon')
const UPLOAD_ICON = icon(uploadSvg, 'button-icon')
const DRAWINGS_ICON = icon(drawingsSvg, 'button-icon')

const LOCKED_TITLE = 'Logi sisse'
const UNLOCKED_TITLE = 'Kihtide failid'

export interface UploadControlOptions {
  onLayerUpdated: () => void
  onLogout: () => void
  onOpenDrawings: () => void
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleString('et-EE', { dateStyle: 'short', timeStyle: 'short' })
}

export class UploadControl extends PopupControl {
  private readonly callbacks: UploadControlOptions
  private loggedIn = false
  private layers: LayerFile[] = []
  private busy = false
  private passwordInput?: HTMLInputElement

  constructor(callbacks: UploadControlOptions) {
    super({ id: 'upload-panel', title: LOCKED_TITLE, icon: LOCKED_ICON })
    this.callbacks = callbacks
  }

  override onAdd(map: MapLibreMap): HTMLElement {
    const container = super.onAdd(map)
    isLoggedIn()
      .then((ok) => (ok ? this.enter() : undefined))
      .catch(() => {})
    return container
  }

  protected override onOpen(): void {
    if (this.loggedIn) void this.loadLayers()
    else this.passwordInput?.focus()
  }

  protected override panelContent(): HTMLElement[] {
    return this.loggedIn ? this.layerPanel() : [this.loginForm()]
  }

  private loginForm(): HTMLElement {
    const input = el('input', 'input')
    input.type = 'password'
    input.autocomplete = 'current-password'
    input.required = true
    this.passwordInput = input

    const label = el('label', 'field', 'Parool')
    label.append(input)

    const submit = el('button', 'button', 'Logi sisse')
    submit.type = 'submit'
    submit.disabled = this.busy

    const form = el('form', 'upload-login')
    form.append(label, submit)
    form.addEventListener('submit', (e) => {
      e.preventDefault()
      this.busy = true
      submit.disabled = true
      login(input.value)
        .then(() => this.enter())
        .catch((err: Error) => {
          this.busy = false
          showToast(err.message, 'error')
          this.renderPanel()
          this.passwordInput?.focus()
        })
    })
    return form
  }

  private layerPanel(): HTMLElement[] {
    const drawings = el('button', 'button upload-drawings', 'Teostusjoonised')
    drawings.type = 'button'
    drawings.insertAdjacentHTML('afterbegin', DRAWINGS_ICON)
    drawings.addEventListener('click', () => {
      this.close()
      this.callbacks.onOpenDrawings()
    })

    const list = el('div', 'upload-list')
    list.append(...this.layers.map((layer) => this.layerRow(layer)))

    const logoutButton = el('button', 'upload-logout', 'Logi välja')
    logoutButton.type = 'button'
    logoutButton.addEventListener('click', () => {
      logout()
        .catch(() => {})
        .finally(() => this.leave())
    })
    return [drawings, list, logoutButton]
  }

  private layerRow(layer: LayerFile): HTMLElement {
    const download = el('a', 'button', 'Lae alla')
    download.insertAdjacentHTML('afterbegin', DOWNLOAD_ICON)
    download.href = layerFileUrl(layer.id)
    download.download = ''

    const input = el('input')
    input.type = 'file'
    input.accept = '.gpkg'
    input.hidden = true
    input.disabled = this.busy
    input.addEventListener('change', () => {
      const file = input.files?.[0]
      input.value = ''
      if (file) void this.upload(layer, file)
    })

    const pick = el('label', this.busy ? 'button is-disabled' : 'button', 'Lae üles')
    pick.insertAdjacentHTML('afterbegin', UPLOAD_ICON)
    pick.append(input)

    const actions = el('div', 'actions')
    actions.append(download, pick)

    const row = el('div', 'upload-row')
    row.append(
      el('div', 'upload-name', layer.label),
      el('div', 'meta', `Muudetud ${formatTime(layer.updatedAt)}`),
      actions,
    )
    return row
  }

  private async upload(layer: LayerFile, file: File): Promise<void> {
    if (!window.confirm(`Asendada kihi „${layer.label}“ andmed failiga „${file.name}“?`)) return
    this.busy = true
    this.renderPanel()
    const pending = showToast(`Laadin üles kihti „${layer.label}“…`, 'info')
    try {
      await uploadLayerFile(layer.id, file)
      showToast(`Kiht „${layer.label}“ uuendatud.`, 'ok')
      this.callbacks.onLayerUpdated()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      pending.dismiss()
    }
    this.busy = false
    await this.loadLayers()
  }

  private async loadLayers(): Promise<void> {
    try {
      this.layers = await listLayerFiles()
    } catch (err) {
      if (!(await isLoggedIn().catch(() => true))) return this.leave()
      showToast((err as Error).message, 'error')
    }
    this.renderPanel()
  }

  private async enter(): Promise<void> {
    this.loggedIn = true
    this.busy = false
    this.setButton(UNLOCKED_ICON, UNLOCKED_TITLE)
    await this.loadLayers()
  }

  private leave(): void {
    this.loggedIn = false
    this.busy = false
    this.layers = []
    this.setButton(LOCKED_ICON, LOCKED_TITLE)
    this.callbacks.onLogout()
    this.renderPanel()
  }
}
