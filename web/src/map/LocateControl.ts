import { GeolocateControl, type Map as MapLibreMap } from 'maplibre-gl'
import { el, icon } from '../dom'
import locateSvg from '../icons/locate.svg?raw'
import './LocateControl.css'

const MIN_ZOOM = 12
const HINT_MS = 4000

const LOCATE_ICON = icon(locateSvg, 'map-button-icon')

export class LocateControl extends GeolocateControl {
  private hint?: HTMLElement
  private hintTimer?: ReturnType<typeof setTimeout>

  constructor() {
    super({
      positionOptions: { enableHighAccuracy: true },
      trackUserLocation: true,
      showAccuracyCircle: false,
    })
    this._updateCamera = ({ coords }) =>
      this._map.flyTo(
        { center: [coords.longitude, coords.latitude], zoom: Math.max(this._map.getZoom(), MIN_ZOOM) },
        { geolocateSource: true },
      )
    this.on('error', (e) =>
      this.showHint(
        e.code === GeolocationPositionError.PERMISSION_DENIED
          ? 'Asukoha luba on keelatud.'
          : 'Asukohta ei õnnestunud leida.',
      ),
    )
    this.on('outofmaxbounds', () => this.showHint('Asukoht on kaardi alast väljas.'))
  }

  override onAdd(map: MapLibreMap): HTMLElement {
    const container = super.onAdd(map)
    container.className = 'maplibregl-ctrl locate-control'
    this._geolocateButton.classList.add('map-button')
    this._geolocateButton.innerHTML = LOCATE_ICON

    const hint = el('div', 'locate-hint')
    hint.setAttribute('role', 'status')
    hint.hidden = true
    container.append(hint)
    this.hint = hint
    return container
  }

  override onRemove(): void {
    clearTimeout(this.hintTimer)
    this.hint = undefined
    super.onRemove()
  }

  private showHint(text: string): void {
    if (!this.hint) return
    this.hint.textContent = text
    this.hint.hidden = false
    clearTimeout(this.hintTimer)
    this.hintTimer = setTimeout(() => {
      if (this.hint) this.hint.hidden = true
    }, HINT_MS)
  }
}
