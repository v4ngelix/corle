export interface LayerFile {
  id: string
  label: string
  updatedAt: string
}

export type DrawingLocation = 'underground' | 'overhead'

export interface Drawing {
  id: number
  name: string
  municipality: string | null
  settlement: string | null
  location: DrawingLocation
  surveyor: string | null
  surveyedOn: string | null
  accuracyClass: number | null
  lengthM: number
  uploadId: number | null
  originalFilename: string | null
  bbox: [west: number, south: number, east: number, north: number]
  attrs: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export interface DrawingForm {
  name: string
  municipality: string
  settlement: string
  location: DrawingLocation | ''
  surveyor: string
  surveyedOn: string
}

export interface MultiLineString {
  type: 'MultiLineString'
  coordinates: number[][][]
}

export interface PreviewLayer {
  name: string
  lines: number
  lengthM: number
  swapped: boolean
  inEstonia: boolean
  geometry: MultiLineString
}

export interface UploadPreview {
  uploadId: number
  filename: string
  layers: PreviewLayer[]
  ignored: { points: number; polygons: number; other: number }
}

async function errorMessage(res: Response): Promise<string> {
  if (res.status === 413) return 'Fail on liiga suur.'
  const body = (await res.json().catch(() => null)) as { error?: string } | null
  return body?.error || `Viga (${res.status}).`
}

async function request(path: string, init?: RequestInit): Promise<Response> {
  const res = await fetch(path, init)
  if (!res.ok) throw new Error(await errorMessage(res))
  return res
}

async function requestJson<T>(path: string, init?: RequestInit): Promise<T> {
  return (await request(path, init)).json()
}

function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

function fileBody(file: File): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file }
}

export async function isLoggedIn(): Promise<boolean> {
  return (await fetch('/api/auth/me')).ok
}

export async function login(password: string): Promise<void> {
  await request('/api/auth/login', jsonBody('POST', { password }))
}

export async function logout(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' })
}

export function listLayerFiles(): Promise<LayerFile[]> {
  return requestJson('/api/layers')
}

export function layerFileUrl(id: string): string {
  return `/api/layers/${encodeURIComponent(id)}.gpkg`
}

export async function uploadLayerFile(id: string, file: File): Promise<void> {
  await request(`/api/layers/${encodeURIComponent(id)}`, fileBody(file))
}

export function listDrawings(): Promise<Drawing[]> {
  return requestJson('/api/drawings')
}

export function uploadDxf(file: File): Promise<UploadPreview> {
  return requestJson(`/api/uploads?filename=${encodeURIComponent(file.name)}`, fileBody(file))
}

export function loadUploadPreview(uploadId: number): Promise<UploadPreview> {
  return requestJson(`/api/uploads/${uploadId}/preview`)
}

export function uploadFileUrl(uploadId: number): string {
  return `/api/uploads/${uploadId}/file`
}

export function saveDrawing(uploadId: number, layers: string[], form: DrawingForm): Promise<Drawing> {
  return requestJson('/api/drawings', jsonBody('POST', { uploadId, layers, ...form }))
}

export function updateDrawing(id: number, form: DrawingForm, layers?: string[]): Promise<Drawing> {
  return requestJson(`/api/drawings/${id}`, jsonBody('PATCH', { ...form, layers }))
}

export async function deleteDrawing(id: number): Promise<void> {
  await request(`/api/drawings/${id}`, { method: 'DELETE' })
}
