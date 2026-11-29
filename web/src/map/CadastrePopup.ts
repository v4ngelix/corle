import { type Map as MapLibreMap, type MapMouseEvent, Popup } from 'maplibre-gl'
import { CADASTRE_POPUP } from '../config'
import { el } from '../dom'
import { toMercator } from './wms'
import './CadastrePopup.css'

type Properties = Record<string, unknown>

function getFeatureUrl([x, y]: [number, number]): string {
  const d = CADASTRE_POPUP.searchRadius
  const params = new URLSearchParams({
    service: 'WFS',
    version: '2.0.0',
    request: 'GetFeature',
    typename: CADASTRE_POPUP.wfsLayer,
    outputFormat: 'application/json',
    srsName: 'EPSG:3857',
    bbox: [x - d, y - d, x + d, y + d, 'EPSG:3857'].join(','),
  })
  return `${CADASTRE_POPUP.url}?${params}`
}

async function fetchFeature(point: [number, number], signal: AbortSignal): Promise<Properties | undefined> {
  const response = await fetch(getFeatureUrl(point), { signal })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  const data = (await response.json()) as { features?: { properties: Properties }[] }
  return data.features?.[0]?.properties
}

function popupBody(...content: (string | Node)[]): HTMLElement {
  const body = el('div', 'cadastre-body')
  body.append(...content)
  return body
}

function registryLink(cadastreId: unknown, text: string): HTMLAnchorElement {
  const link = el('a', 'cadastre-link', text)
  link.href = CADASTRE_POPUP.registryUrl + encodeURIComponent(String(cadastreId))
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  return link
}

function details(props: Properties): HTMLElement {
  const table = el('table', 'cadastre-table')
  for (const [field, label] of CADASTRE_POPUP.fields) {
    const value = props[field]
    if (value === null || value === undefined || value === '') continue
    const content = field === 'kinnistu' && props.tunnus ? registryLink(props.tunnus, String(value)) : String(value)
    const valueCell = el('td', 'cadastre-value')
    valueCell.append(content)
    const row = table.insertRow()
    row.className = 'cadastre-row'
    row.append(el('td', 'cadastre-label', `${label}:`), valueCell)
  }
  return popupBody(el('div', 'cadastre-title', 'Katastriüksus'), table)
}

export class CadastrePopup {
  private readonly map: MapLibreMap
  private readonly popup = new Popup({ maxWidth: '18.75rem' })
  private request?: AbortController

  constructor(map: MapLibreMap) {
    this.map = map
    map.on('dblclick', this.onDoubleClick)
  }

  private readonly onDoubleClick = async (e: MapMouseEvent): Promise<void> => {
    const { map } = this
    if (map.getZoom() < CADASTRE_POPUP.minZoom) return
    if (map.getLayoutProperty(CADASTRE_POPUP.overlayId, 'visibility') === 'none') return

    this.request?.abort()
    const request = new AbortController()
    this.request = request

    let content: HTMLElement
    try {
      const props = await fetchFeature(toMercator(e.lngLat.toArray()), request.signal)
      content = props ? details(props) : popupBody('Selles punktis puudub katastriüksus.')
    } catch (error) {
      if (request.signal.aborted) return
      console.error('Cadastre WFS request failed', error)
      content = popupBody('Päringu viga.')
    }
    this.popup.setLngLat(e.lngLat).setDOMContent(content).addTo(map)
  }
}
