export type CatalogProvider = { id: string; name: string }
export type CatalogField = { id: string; name: string; parent?: string }
export type CatalogExam = {
  id: string
  providerId: string
  code: string | null
  name: string
  isSample: boolean
  acquired: boolean
  fields: string[]
}
export type Catalog = { providers: CatalogProvider[]; fields: CatalogField[]; exams: CatalogExam[] }

const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null
const isCatalog = (value: unknown): value is Catalog =>
  isRecord(value) &&
  Array.isArray(value['providers']) &&
  Array.isArray(value['fields']) &&
  Array.isArray(value['exams'])

export const loadCatalog = async (field?: string): Promise<Catalog> => {
  const query = field ? `?field=${encodeURIComponent(field)}` : ''
  const response = await fetch(`/api/catalog${query}`)
  if (!response.ok) throw new Error('資格カタログを読み込めませんでした。')
  const payload: unknown = await response.json()
  if (!isCatalog(payload)) throw new Error('資格カタログの応答形式が正しくありません。')
  return payload
}
