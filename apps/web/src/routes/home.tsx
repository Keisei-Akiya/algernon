import { useNavigate } from '@tanstack/solid-router'
import { ExamList } from '#modules/exam/client.ts'
import { usePractice } from '#apps/web/src/practice-context.tsx'

export const HomeRoute = () => {
  const navigate = useNavigate()
  const { question } = usePractice()
  return (
    <ExamList
      hasLastPosition={Boolean(localStorage.getItem('algernon:last-question'))}
      onOpen={() => void navigate({ to: '/map' })}
      onResume={() => {
        const lastQuestion = localStorage.getItem('algernon:last-question')
        if (lastQuestion) {
          void question.load(lastQuestion).then(() => navigate({ to: '/quiz' }))
        } else void navigate({ to: '/map' })
      }}
    />
  )
}
