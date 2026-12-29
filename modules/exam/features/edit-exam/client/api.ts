import type { ExamWrite } from '#modules/exam/features/edit-exam/contract.ts'

export const saveExam = async (id: string | undefined, input: ExamWrite): Promise<void> => {
  const response = await fetch(id ? `/api/exams/${encodeURIComponent(id)}` : '/api/exams', {
    method: id ? 'PUT' : 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(input),
  })
  if (!response.ok) {
    const payload: unknown = await response.json().catch(() => null)
    const detail = typeof payload === 'object' && payload !== null && 'detail' in payload ? payload.detail : undefined
    throw new Error(typeof detail === 'string' ? detail : '資格を保存できませんでした。')
  }
}
