import { useNavigate } from '@tanstack/solid-router'
import { FieldTree } from '#modules/concept/client.ts'
import { usePractice } from '#apps/web/src/practice-context.tsx'

export const MapRoute = () => {
  const navigate = useNavigate()
  const { question, answer } = usePractice()
  const openQuiz = () => {
    answer.reset()
    void question.load().then(() => navigate({ to: '/quiz' }))
  }
  return <FieldTree onBack={() => void navigate({ to: '/' })} onAll={openQuiz} />
}
