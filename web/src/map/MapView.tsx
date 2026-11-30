import { addProtocol, type LayerSpecification, MapLibreMap, type SourceSpecification } from 'maplibre-gl'
import { Protocol } from 'pmtiles'
import { useEffect, useEffectEvent, useRef } from 'react'
import './worker'
import { BASEMAPS, LAYER_GROUPS, MAX_BOUNDS, MAX_ZOOM, OVERLAYS, TILE_LAYERS } from '../config'
import { CadastrePopup } from './CadastrePopup'
import { LayerControl } from './LayerControl'
import { type LayerState, loadLayerState } from './layerState'
import { LocateControl } from './LocateControl'
import { overlayLayers, overlaySources, reloadStaticLayers } from './overlays'
import { UploadControl } from './UploadControl'
import { loadView, saveView } from './viewHash'
import { WmsImageUpdater } from './wms'
import { ZoomControl } from './ZoomControl'
import './MapView.css'

addProtocol('pmtiles', new Protocol().tile)

const sources: Record<string, SourceSpecification> = {
  ...Object.fromEntries(
    TILE_LAYERS.map(({ id, tiles, scheme, maxzoom, attribution }) => [
      id,
      { type: 'raster', tileSize: 256, tiles, scheme, maxzoom, attribution },
    ]),
  ),
  ...overlaySources,
}

function buildLayers(state: LayerState): LayerSpecification[] {
  const basemapLayers = BASEMAPS.find((b) => b.id === state.basemap)?.layers ?? []
  return [
    ...TILE_LAYERS.map(({ id }): LayerSpecification => ({
      id,
      type: 'raster',
      source: id,
      layout: { visibility: basemapLayers.includes(id) ? 'visible' : 'none' },
    })),
    ...OVERLAYS.flatMap((o) => overlayLayers(o, state.overlays.includes(o.id))),
  ]
}

interface MapViewProps {
  onReady: (map: MapLibreMap | null) => void
  onLogout: () => void
  onOpenDrawings: () => void
}

export function MapView({ onReady, onLogout, onOpenDrawings }: MapViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const ready = useEffectEvent(onReady)
  const loggedOut = useEffectEvent(onLogout)
  const openDrawings = useEffectEvent(onOpenDrawings)

  useEffect(() => {
    const layerState = loadLayerState()
    const view = loadView()
    const map = new MapLibreMap({
      container: containerRef.current!,
      center: view.center,
      zoom: view.zoom,
      maxZoom: MAX_ZOOM,
      maxBounds: MAX_BOUNDS,
      style: { version: 8, sources, layers: buildLayers(layerState) },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      attributionControl: { compact: false, customAttribution: 'Teostaja: Regio OÜ' },
      locale: {
        'GeolocateControl.FindMyLocation': 'Minu asukoht',
        'GeolocateControl.LocationNotAvailable': 'Asukoht pole saadaval',
      },
    })
    map.touchZoomRotate.disableRotation()
    map.keyboard.disableRotation()
    map.doubleClickZoom.disable()
    map.on('moveend', () => saveView(map))
    new CadastrePopup(map)
    for (const overlay of OVERLAYS) {
      if (overlay.kind === 'wms' && !overlay.tiled) new WmsImageUpdater(map, overlay)
    }
    map.addControl(new ZoomControl(), 'top-left')
    map.addControl(new LocateControl(), 'top-right')
    map.addControl(
      new UploadControl({
        onLayerUpdated: () => reloadStaticLayers(map),
        onLogout: () => loggedOut(),
        onOpenDrawings: () => openDrawings(),
      }),
      'top-right',
    )
    map.addControl(new LayerControl(BASEMAPS, OVERLAYS, LAYER_GROUPS, layerState), 'top-right')
    ready(map)
    return () => {
      ready(null)
      map.remove()
    }
  }, [])

  return <div ref={containerRef} className="map" />
}
