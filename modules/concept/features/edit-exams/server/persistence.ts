import type { AnyD1Database } from 'drizzle-orm/d1'

export type ExamRecordInput = {
  id: string
  providerId: string
  name: string
  code: string | null
  acquired: boolean
  fields: string[]
}
export type ExamRecordResult = 'saved' | 'not-found' | 'invalid-provider' | 'invalid-fields'

const validReferences = async (
  database: AnyD1Database,
  input: ExamRecordInput,
): Promise<ExamRecordResult | undefined> => {
  const provider = await database
    .prepare('SELECT id FROM providers WHERE id = ?')
    .bind(input.providerId)
    .first<{ id: string }>()
  if (!provider) return 'invalid-provider'
  if (input.fields.length) {
    const rows = await database
      .prepare(`SELECT id FROM fields WHERE id IN (${input.fields.map(() => '?').join(',')})`)
      .bind(...input.fields)
      .all<{ id: string }>()
    if (rows.results.length !== new Set(input.fields).size) return 'invalid-fields'
  }
  return undefined
}

export const createExamRecord = async (database: AnyD1Database, input: ExamRecordInput): Promise<ExamRecordResult> => {
  const invalid = await validReferences(database, input)
  if (invalid) return invalid
  const order = await database
    .prepare('SELECT COALESCE(MAX(sort_order), -1) + 1 AS value FROM exams')
    .first<{ value: number }>()
  await database.batch([
    database
      .prepare(
        'INSERT INTO exams (id, provider_id, code, name, is_sample, acquired, sort_order) VALUES (?, ?, ?, ?, 0, ?, ?)',
      )
      .bind(input.id, input.providerId, input.code, input.name, input.acquired ? 1 : 0, order?.value ?? 0),
    ...input.fields.map((fieldId) =>
      database.prepare('INSERT INTO exam_fields (exam_id, field_id) VALUES (?, ?)').bind(input.id, fieldId),
    ),
  ])
  return 'saved'
}

export const updateExamRecord = async (database: AnyD1Database, input: ExamRecordInput): Promise<ExamRecordResult> => {
  const existing = await database.prepare('SELECT id FROM exams WHERE id = ?').bind(input.id).first<{ id: string }>()
  if (!existing) return 'not-found'
  const invalid = await validReferences(database, input)
  if (invalid) return invalid
  await database.batch([
    database
      .prepare('UPDATE exams SET provider_id = ?, code = ?, name = ?, acquired = ? WHERE id = ?')
      .bind(input.providerId, input.code, input.name, input.acquired ? 1 : 0, input.id),
    database.prepare('DELETE FROM exam_fields WHERE exam_id = ?').bind(input.id),
    ...input.fields.map((fieldId) =>
      database.prepare('INSERT INTO exam_fields (exam_id, field_id) VALUES (?, ?)').bind(input.id, fieldId),
    ),
  ])
  return 'saved'
}
