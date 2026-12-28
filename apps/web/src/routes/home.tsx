import { useNavigate } from '@tanstack/solid-router'
import { ExamList } from '#modules/exam/client.ts'
import { getLastQuestion } from '#modules/practice/client.ts'
import { usePractice } from '#apps/web/src/practice-context.tsx'

export const HomeRoute = () => {
  const navigate = useNavigate()
  const { question, answer } = usePractice()
  return (
    <ExamList
      hasLastPosition={Boolean(getLastQuestion())}
      onAdd={() => void navigate({ to: '/exams/new' })}
      onEdit={(examId) => void navigate({ to: '/exams/$examId', params: { examId } })}
      onBrowseFields={() => void navigate({ to: '/map' })}
      onResume={() => {
        answer.reset()
        const lastQuestion = getLastQuestion()
        if (lastQuestion) {
          void question.load(lastQuestion).then(() => navigate({ to: '/quiz' }))
        } else void navigate({ to: '/map' })
      }}
    />
  )
}
