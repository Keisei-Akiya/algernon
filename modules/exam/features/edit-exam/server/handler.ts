import { createExamRecord, updateExamRecord } from '#modules/concept/server.ts'
import type { ExamRecordInput, ExamRecordResult } from '#modules/concept/server.ts'
import type { ExamWrite } from '#modules/exam/features/edit-exam/server/rules.ts'
import type { AnyD1Database } from 'drizzle-orm/d1'

const uuidV7 = (): string => {
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  const timestamp = Date.now()
  for (let index = 5; index >= 0; index -= 1) bytes[index] = Math.floor(timestamp / 2 ** (index * 8)) & 255
  bytes[6] = ((bytes[6] ?? 0) & 15) | 112
  bytes[8] = ((bytes[8] ?? 0) & 63) | 128
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export type ExamWriteResult = { kind: ExamRecordResult; id?: string }

const record = (id: string, input: ExamWrite): ExamRecordInput => ({
  id,
  providerId: input.providerId,
  name: input.name,
  code: input.code || null,
  acquired: input.acquired,
  fields: input.fields,
})

export const createExam = async (database: AnyD1Database, input: ExamWrite): Promise<ExamWriteResult> => {
  const id = uuidV7()
  const kind = await createExamRecord(database, record(id, input))
  return kind === 'saved' ? { kind, id } : { kind }
}

export const updateExam = async (database: AnyD1Database, id: string, input: ExamWrite): Promise<ExamWriteResult> => ({
  kind: await updateExamRecord(database, record(id, input)),
  id,
})
