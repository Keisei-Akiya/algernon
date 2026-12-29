import { useNavigate } from '@tanstack/solid-router'
import { FieldTree } from '#modules/concept/client.ts'
import { getLastQuestion } from '#modules/practice/client.ts'
import { usePractice } from '#apps/web/src/practice-context.tsx'

export const HomeRoute = () => {
  const navigate = useNavigate()
  const { question, answer } = usePractice()
  const openQuiz = () => {
    answer.reset()
    void question.load().then(() => navigate({ to: '/quiz' }))
  }
  return (
    <FieldTree
      hasLastPosition={Boolean(getLastQuestion())}
      onAdd={(fieldId) => {
        sessionStorage.setItem('algernon-selected-field', fieldId)
        void navigate({ to: '/exams/new' })
      }}
      onEdit={(examId, fieldId) => {
        sessionStorage.setItem('algernon-selected-field', fieldId)
        void navigate({ to: '/exams/$examId', params: { examId } })
      }}
      onResume={() => {
        answer.reset()
        const lastQuestion = getLastQuestion()
        if (lastQuestion) void question.load(lastQuestion).then(() => navigate({ to: '/quiz' }))
      }}
      onSolve={openQuiz}
    />
  )
}
