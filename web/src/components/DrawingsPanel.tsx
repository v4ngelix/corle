import type { Map as MapLibreMap, PaddingOptions } from 'maplibre-gl'
import { type FormEvent, useEffect, useMemo, useRef, useState } from 'react'
import {
  deleteDrawing,
  type Drawing,
  type DrawingForm,
  type DrawingLocation,
  listDrawings,
  loadUploadPreview,
  type PreviewLayer,
  saveDrawing,
  updateDrawing,
  uploadDxf,
  uploadFileUrl,
  type UploadPreview,
} from '../api'
import { DxfPreviewLayer } from '../map/DxfPreviewLayer'
import { reloadDrawings, setHiddenDrawing } from '../map/overlays'
import { formatDate } from '../surveyDate'
import { showToast } from '../toast'
import { SurveyDateField } from './SurveyDateField'
import './DrawingsPanel.css'

interface LayerPick {
  preview: UploadPreview
  selected: Set<string>
}

type Mode =
  | { kind: 'list' }
  | { kind: 'upload'; pick: LayerPick; form: DrawingForm }
  | { kind: 'edit'; drawing: Drawing; pick: LayerPick | null; form: DrawingForm }

const TITLES: Record<Mode['kind'], string> = {
  list: 'Teostusjoonised',
  upload: 'Lisa teostusjoonis',
  edit: 'Muuda teostusjoonist',
}

const LOCATION_LABELS: Record<DrawingLocation, string> = { underground: 'Maa-alune', overhead: 'Õhuliin' }

const EMPTY_FORM: DrawingForm = { name: '', municipality: '', settlement: '', location: '', surveyor: '', surveyedOn: '' }

const numberFormat = new Intl.NumberFormat('et-EE', { maximumFractionDigits: 1 })

function formatLength(m: number): string {
  return m < 1000 ? `${Math.round(m)} m` : `${numberFormat.format(m / 1000)} km`
}

function formOf(d: Drawing): DrawingForm {
  return {
    name: d.name,
    municipality: d.municipality ?? '',
    settlement: d.settlement ?? '',
    location: d.location,
    surveyor: d.surveyor ?? '',
    surveyedOn: d.surveyedOn ?? '',
  }
}

function matches(d: Drawing, query: string): boolean {
  const q = query.trim().toLowerCase()
  if (!q) return true
  return [d.name, d.municipality, d.settlement, d.surveyor, d.originalFilename].some((v) => v?.toLowerCase().includes(q))
}

function placeOf(d: Drawing): string {
  return [d.settlement, d.municipality].filter(Boolean).join(', ')
}

function detailsOf(d: Drawing): string {
  return [LOCATION_LABELS[d.location], d.surveyedOn && formatDate(d.surveyedOn), formatLength(d.lengthM)]
    .filter(Boolean)
    .join(' · ')
}

function layerSummary(layer: PreviewLayer): string {
  if (!layer.inEstonia) return 'väljaspool Eestit'
  return [`${layer.lines} joont`, formatLength(layer.lengthM), layer.swapped && 'X/Y parandatud']
    .filter(Boolean)
    .join(' · ')
}

function ignoredText({ points, polygons, other }: UploadPreview['ignored']): string {
  const parts = [
    points && `${points} punkti/teksti`,
    polygons && `${polygons} pinda`,
    other && `${other} muud objekti`,
  ].filter(Boolean)
  return parts.length ? `Eiratud: ${parts.join(', ')}.` : ''
}

function toggled(set: Set<string>, value: string): Set<string> {
  const next = new Set(set)
  if (next.has(value)) next.delete(value)
  else next.add(value)
  return next
}

function selectableNames({ preview }: LayerPick): string[] {
  return preview.layers.filter((l) => l.inEstonia).map((l) => l.name)
}

function allToggled(pick: LayerPick): Set<string> {
  const names = selectableNames(pick)
  return names.every((name) => pick.selected.has(name)) ? new Set() : new Set(names)
}

function selectedLayerNames({ preview, selected }: LayerPick): string[] {
  if (selected.size === 0) throw new Error('Vali vähemalt üks kiht.')
  return preview.layers.filter((l) => selected.has(l.name)).map((l) => l.name)
}

async function loadSavedPick(uploadId: number, drawing: Drawing): Promise<LayerPick> {
  const preview = await loadUploadPreview(uploadId)
  const saved = Array.isArray(drawing.attrs.DXF_LAYERS) ? (drawing.attrs.DXF_LAYERS as string[]) : []
  const available = new Set(preview.layers.map((l) => l.name))
  return { preview, selected: new Set(saved.filter((name) => available.has(name))) }
}

function FormFields({ form, onChange }: { form: DrawingForm; onChange: (form: DrawingForm) => void }) {
  const textField = (key: keyof DrawingForm, label: string, required = false) => (
    <label className="field">
      {label}
      <input
        className="input"
        required={required}
        value={form[key]}
        onChange={(e) => onChange({ ...form, [key]: e.target.value })}
      />
    </label>
  )
  return (
    <>
      {textField('name', 'Nimi', true)}
      {textField('municipality', 'Omavalitsus')}
      {textField('settlement', 'Asustusüksus')}
      <fieldset className="drawings-location">
        <legend>Asukoht</legend>
        {(['underground', 'overhead'] as const).map((location) => (
          <label key={location} className="choice">
            <input
              type="radio"
              name="location"
              required
              checked={form.location === location}
              onChange={() => onChange({ ...form, location })}
            />
            {LOCATION_LABELS[location]}
          </label>
        ))}
      </fieldset>
      {textField('surveyor', 'Mõõdistaja')}
      <SurveyDateField value={form.surveyedOn} onChange={(surveyedOn) => onChange({ ...form, surveyedOn })} />
    </>
  )
}

interface LayerPickerProps {
  pick: LayerPick
  onToggle: (name: string) => void
  onToggleAll: () => void
  onZoom: () => void
}

function LayerPicker({ pick, onToggle, onToggleAll, onZoom }: LayerPickerProps) {
  const selectable = selectableNames(pick)
  const selectedCount = selectable.filter((name) => pick.selected.has(name)).length
  const allSelected = selectable.length > 0 && selectedCount === selectable.length
  const selectedLength = pick.preview.layers
    .filter((l) => pick.selected.has(l.name))
    .reduce((sum, l) => sum + l.lengthM, 0)
  return (
    <>
      <p className="meta">{pick.preview.filename}</p>
      <fieldset>
        <legend>Vali võrgu kihid</legend>
        <label className={`choice drawings-layer-all${selectable.length ? '' : ' is-disabled'}`}>
          <input
            type="checkbox"
            disabled={!selectable.length}
            checked={allSelected}
            ref={(input) => {
              if (input) input.indeterminate = selectedCount > 0 && !allSelected
            }}
            onChange={onToggleAll}
          />
          Vali kõik
        </label>
        {pick.preview.layers.map((layer) => (
          <label key={layer.name} className={`choice drawings-layer${layer.inEstonia ? '' : ' is-disabled'}`}>
            <input
              type="checkbox"
              disabled={!layer.inEstonia}
              checked={pick.selected.has(layer.name)}
              onChange={() => onToggle(layer.name)}
            />
            <span className="drawings-layer-name">{layer.name}</span>
            <span className="meta">{layerSummary(layer)}</span>
          </label>
        ))}
      </fieldset>
      <p className="meta drawings-info">
        Valitud kokku: {formatLength(selectedLength)}. {ignoredText(pick.preview.ignored)}
      </p>
      <button type="button" className="button" onClick={onZoom}>
        Suumi valikule
      </button>
    </>
  )
}

interface DrawingItemProps {
  drawing: Drawing
  busy: boolean
  onZoom: () => void
  onEdit: () => void
  onRemove: () => void
}

function DrawingItem({ drawing, busy, onZoom, onEdit, onRemove }: DrawingItemProps) {
  return (
    <li className="drawings-entry">
      <button type="button" className="drawings-summary" title="Suumi joonisele" onClick={onZoom}>
        <span className="drawings-name">{drawing.name}</span>
        <span className="meta">{placeOf(drawing)}</span>
        <span className="meta">{detailsOf(drawing)}</span>
      </button>
      <div className="actions">
        <button type="button" className="button" disabled={busy} onClick={onEdit}>
          Muuda
        </button>
        {drawing.uploadId !== null && (
          <a className="button" href={uploadFileUrl(drawing.uploadId)} download>
            Algne fail
          </a>
        )}
        <button type="button" className="button" disabled={busy} onClick={onRemove}>
          Kustuta
        </button>
      </div>
    </li>
  )
}

export function DrawingsPanel({ map, onClose }: { map: MapLibreMap; onClose: () => void }) {
  const [drawings, setDrawings] = useState<Drawing[]>([])
  const [filter, setFilter] = useState('')
  const [mode, setMode] = useState<Mode>({ kind: 'list' })
  const [busy, setBusy] = useState(false)
  const panelRef = useRef<HTMLElement>(null)
  const previewLayer = useMemo(() => new DxfPreviewLayer(map), [map])

  const pick = mode.kind === 'list' ? null : mode.pick
  const preview = pick?.preview
  const hiddenDrawingId = mode.kind === 'edit' && mode.pick ? mode.drawing.id : null

  useEffect(() => {
    let active = true
    listDrawings()
      .then((list) => active && setDrawings(list))
      .catch((err: Error) => active && showToast(err.message, 'error'))
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (pick) previewLayer.show(pick.preview.layers, pick.selected)
  }, [previewLayer, pick])

  useEffect(() => {
    if (!preview) return
    return () => previewLayer.clear()
  }, [previewLayer, preview])

  useEffect(() => {
    if (hiddenDrawingId === null) return
    setHiddenDrawing(map, hiddenDrawingId)
    return () => setHiddenDrawing(map, null)
  }, [map, hiddenDrawingId])

  const fitPadding = (): PaddingOptions => {
    const base = { top: 60, bottom: 40, left: 40, right: 40 }
    const panel = panelRef.current?.getBoundingClientRect()
    if (!panel) return base
    const isBottomSheet = panel.top > window.innerHeight / 3
    return isBottomSheet
      ? { ...base, bottom: window.innerHeight - panel.top + 20 }
      : { ...base, right: window.innerWidth - panel.left + 20 }
  }

  const zoomToPick = (target: LayerPick) => previewLayer.fit(target.preview.layers, target.selected, fitPadding())

  const zoomToDrawing = (d: Drawing) => map.fitBounds(d.bbox, { padding: fitPadding(), maxZoom: 18 })

  const run = async (work: () => Promise<void>) => {
    setBusy(true)
    try {
      await work()
    } catch (err) {
      showToast((err as Error).message, 'error')
    } finally {
      setBusy(false)
    }
  }

  const refresh = async () => {
    reloadDrawings(map)
    setDrawings(await listDrawings())
  }

  const onFile = (file: File) =>
    run(async () => {
      const uploadPick = { preview: await uploadDxf(file), selected: new Set<string>() }
      setMode({ kind: 'upload', pick: uploadPick, form: { ...EMPTY_FORM, name: file.name.replace(/\.dxf$/i, '') } })
      zoomToPick(uploadPick)
    })

  const onEdit = (drawing: Drawing) =>
    run(async () => {
      const savedPick = drawing.uploadId === null ? null : await loadSavedPick(drawing.uploadId, drawing)
      setMode({ kind: 'edit', drawing, pick: savedPick, form: formOf(drawing) })
      if (savedPick) zoomToPick(savedPick)
    })

  const onRemove = (drawing: Drawing) => {
    if (!window.confirm(`Kustutada teostusjoonis „${drawing.name}“? Ka algne fail kustutatakse.`)) return
    void run(async () => {
      await deleteDrawing(drawing.id)
      showToast(`„${drawing.name}“ kustutatud.`)
      await refresh()
    })
  }

  const updateSelection = (change: (pick: LayerPick) => Set<string>) =>
    setMode((current) =>
      current.kind === 'list' || !current.pick
        ? current
        : { ...current, pick: { ...current.pick, selected: change(current.pick) } },
    )

  const toggleLayer = (name: string) => updateSelection((p) => toggled(p.selected, name))

  const toggleAllLayers = () => updateSelection(allToggled)

  const setForm = (form: DrawingForm) => setMode((current) => (current.kind === 'list' ? current : { ...current, form }))

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (mode.kind === 'list') return
    void run(async () => {
      if (mode.kind === 'upload') {
        const saved = await saveDrawing(mode.pick.preview.uploadId, selectedLayerNames(mode.pick), mode.form)
        showToast(`„${saved.name}“ salvestatud.`)
      } else {
        const layers = mode.pick ? selectedLayerNames(mode.pick) : undefined
        const saved = await updateDrawing(mode.drawing.id, mode.form, layers)
        showToast(`„${saved.name}“ muudetud.`)
      }
      setMode({ kind: 'list' })
      await refresh()
    })
  }

  const visible = drawings.filter((d) => matches(d, filter))
  const count = visible.length === drawings.length ? `${drawings.length}` : `${visible.length} / ${drawings.length}`

  return (
    <aside ref={panelRef} className="drawings-panel" aria-label="Teostusjoonised">
      <header className="drawings-header">
        <h2 className="drawings-title">{TITLES[mode.kind]}</h2>
        <button type="button" className="drawings-close" aria-label="Sulge" onClick={onClose}>
          ×
        </button>
      </header>

      <div className="drawings-body">
        {mode.kind === 'list' ? (
          <>
            <div className="drawings-toolbar">
              <label className={busy ? 'button is-disabled' : 'button'}>
                {busy ? 'Loen faili…' : 'Lisa teostusjoonis (DXF)'}
                <input
                  type="file"
                  accept=".dxf"
                  hidden
                  disabled={busy}
                  onChange={(e) => {
                    const file = e.target.files?.[0]
                    e.target.value = ''
                    if (file) void onFile(file)
                  }}
                />
              </label>
              <input
                type="search"
                className="input"
                placeholder="Otsi nime, küla, valla järgi"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              />
            </div>
            <p className="meta drawings-info">{count} joonist</p>
            <ul className="drawings-list">
              {visible.map((drawing) => (
                <DrawingItem
                  key={drawing.id}
                  drawing={drawing}
                  busy={busy}
                  onZoom={() => zoomToDrawing(drawing)}
                  onEdit={() => void onEdit(drawing)}
                  onRemove={() => onRemove(drawing)}
                />
              ))}
            </ul>
          </>
        ) : (
          <form className="drawings-form" onSubmit={submit}>
            {pick && <LayerPicker pick={pick} onToggle={toggleLayer} onToggleAll={toggleAllLayers} onZoom={() => zoomToPick(pick)} />}
            <FormFields form={mode.form} onChange={setForm} />
            <div className="actions">
              <button type="submit" className="button button-primary" disabled={busy}>
                {busy ? 'Salvestan…' : 'Salvesta'}
              </button>
              <button type="button" className="button" disabled={busy} onClick={() => setMode({ kind: 'list' })}>
                Tühista
              </button>
            </div>
          </form>
        )}
      </div>
    </aside>
  )
}
