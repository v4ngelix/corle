import { type Map as MapLibreMap, NavigationControl } from 'maplibre-gl'
import { icon } from '../dom'
import zoomInSvg from '../icons/zoom-in.svg?raw'
import zoomOutSvg from '../icons/zoom-out.svg?raw'
import './ZoomControl.css'

const EPSILON = 1e-6

export class ZoomControl extends NavigationControl {
  constructor() {
    super({ showCompass: false })
    this._updateZoomButtons = () => {
      const zoom = this._map.getZoom()
      const isMax = zoom >= this._map.getMaxZoom() - EPSILON
      const isMin = zoom <= this._map.getMinZoom(true) + EPSILON
      this._zoomInButton.disabled = isMax
      this._zoomOutButton.disabled = isMin
      this._zoomInButton.setAttribute('aria-disabled', String(isMax))
      this._zoomOutButton.setAttribute('aria-disabled', String(isMin))
    }
  }

  override onAdd(map: MapLibreMap): HTMLElement {
    const container = super.onAdd(map)
    container.classList.add('zoom-control')
    this._zoomInButton.classList.add('zoom-button')
    this._zoomInButton.innerHTML = icon(zoomInSvg, 'zoom-icon')
    this._zoomOutButton.classList.add('zoom-button')
    this._zoomOutButton.innerHTML = icon(zoomOutSvg, 'zoom-icon')
    return container
  }
}
