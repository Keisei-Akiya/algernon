import { useNavigate, useParams } from '@tanstack/solid-router'
import { createEffect, createSignal } from 'solid-js'
import { loadCatalog, CurriculumGraph } from '#modules/concept/client.ts'
import type { ExamId } from '#modules/exam/client.ts'
import { usePractice } from '#apps/web/src/practice-context.tsx'

export const ExamDetailRoute = () => {
  const params = useParams({ from: '/exams/$examId' })
  const navigate = useNavigate()
  const examId = (): ExamId => params().examId
  const practice = usePractice()
  const [name, setName] = createSignal('資格')
  createEffect(
    () => examId(),
    (id) => void loadCatalog().then((catalog) => setName(catalog.exams.find((exam) => exam.id === id)?.name ?? '資格')),
  )
  const solve = () => {
    practice.answer.reset()
    void practice.question.load().then(() => navigate({ to: '/quiz' }))
  }
  return (
    <main class="screen exam-detail">
      <h1 class="visually-hidden">{name()}</h1>
      <CurriculumGraph examId={params().examId} examName={name()} />
      <div class="exam-detail-actions">
        <button type="button" onClick={solve}>
          問題を解く
        </button>
        <button
          type="button"
          onClick={() => void navigate({ to: '/exams/$examId/edit', params: { examId: params().examId } })}
        >
          編集する
        </button>
      </div>
    </main>
  )
}
