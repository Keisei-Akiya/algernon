import { readCatalogRows } from '#modules/concept/features/get-catalog/server/persistence.ts'
import type { AnyD1Database } from 'drizzle-orm/d1'

export const getCatalog = async (database: AnyD1Database, requestedField?: string) => {
  const { providerRows, fieldRows, closureRows, examRows, examFieldRows } = await readCatalogRows(database)
  const parentByField = new Map(
    closureRows.filter(({ depth }) => depth === 1).map(({ descendantId, ancestorId }) => [descendantId, ancestorId]),
  )
  const fieldIdsByExam = new Map<string, string[]>()
  for (const { examId, fieldId } of examFieldRows) {
    fieldIdsByExam.set(examId, [...(fieldIdsByExam.get(examId) ?? []), fieldId])
  }
  const descendantIds = requestedField
    ? new Set(
        closureRows.filter(({ ancestorId }) => ancestorId === requestedField).map(({ descendantId }) => descendantId),
      )
    : undefined
  return {
    providers: providerRows.map(({ id, name }) => ({ id, name })),
    fields: fieldRows.map(({ id, name }) => ({
      id,
      name,
      ...(parentByField.has(id) ? { parent: parentByField.get(id) } : {}),
    })),
    exams: examRows
      .filter(
        ({ id }) => !descendantIds || (fieldIdsByExam.get(id) ?? []).some((fieldId) => descendantIds.has(fieldId)),
      )
      .map(({ id, providerId, code, name, isSample, acquired }) => ({
        id,
        providerId,
        code,
        name,
        isSample,
        acquired,
        fields: fieldIdsByExam.get(id) ?? [],
      })),
  }
}
