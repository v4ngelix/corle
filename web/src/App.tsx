import type { Map as MapLibreMap } from 'maplibre-gl'
import { useState } from 'react'
import { AddressSearch } from './components/AddressSearch'
import { DrawingsPanel } from './components/DrawingsPanel'
import { Logo } from './components/Logo'
import { MapView } from './map/MapView'
import './App.css'

export default function App() {
  const [map, setMap] = useState<MapLibreMap | null>(null)
  const [drawingsOpen, setDrawingsOpen] = useState(false)
  const closeDrawings = () => setDrawingsOpen(false)

  return (
    <>
      <MapView onReady={setMap} onLogout={closeDrawings} onOpenDrawings={() => setDrawingsOpen(true)} />
      <div className="toolbar">
        <Logo />
        <AddressSearch map={map} />
      </div>
      {map && drawingsOpen && <DrawingsPanel map={map} onClose={closeDrawings} />}
    </>
  )
}
