import { data } from 'virtual:algernon-ontology'

export type Field = { id: string; label: string; parent?: string }
export type Exam = { id: string; label: string; fields: readonly string[] }

export const fields: readonly Field[] = data.fields
export const exams: readonly Exam[] = data.exams.map(({ id, label, code, fields: examFields }) => ({
  id,
  label: code ?? label,
  fields: examFields,
}))

export const examsUnderField = (fieldId: string): readonly Exam[] => {
  const descendants = new Set([fieldId])
  let changed = true
  while (changed) {
    changed = false
    for (const field of fields) {
      if (field.parent && descendants.has(field.parent) && !descendants.has(field.id)) {
        descendants.add(field.id)
        changed = true
      }
    }
  }
  return exams.filter((exam) => exam.fields.some((examField) => descendants.has(examField)))
}
