export type Field = { id: string; label: string; parent?: string }
export type Exam = { id: string; label: string; fields: readonly string[] }

export const fields: readonly Field[] = [
  { id: '情報技術', label: '情報技術' },
  { id: 'クラウド', label: 'クラウド', parent: '情報技術' },
  { id: 'セキュリティ', label: 'セキュリティ', parent: '情報技術' },
  { id: 'アクセス管理', label: 'アクセス管理', parent: 'セキュリティ' },
  { id: '機械学習', label: '機械学習', parent: '情報技術' },
]

export const exams: readonly Exam[] = [
  { id: 'AZ-900', label: 'AZ-900', fields: ['クラウド'] },
  { id: 'AZ-104', label: 'AZ-104', fields: ['クラウド', 'アクセス管理'] },
  { id: '支援士', label: '情報処理安全確保支援士', fields: ['セキュリティ'] },
  { id: 'G検定', label: 'G検定', fields: ['機械学習'] },
]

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
