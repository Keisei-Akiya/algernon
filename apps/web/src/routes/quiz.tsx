import { useNavigate } from '@tanstack/solid-router'
import { createEffect } from 'solid-js'
import { Quiz, rememberQuestion } from '#modules/practice/client.ts'
import { usePractice } from '#apps/web/src/practice-context.tsx'

export const QuizRoute = () => {
  const navigate = useNavigate()
  const { question, answer } = usePractice()
  createEffect(
    () => question.question(),
    (current) => {
      if (!current) void question.load()
    },
  )
  const submit = async (choiceId: string, reason: string) => {
    const current = question.question()
    if (!current) return
    await answer.submit(current.id, choiceId, reason)
    if (answer.outcome()) {
      rememberQuestion(current.id)
      void navigate({ to: '/result' })
    }
  }
  return (
    <Quiz
      question={question.question()}
      loading={question.loading() || answer.loading()}
      error={answer.error() || question.error()}
      onBack={() => void navigate({ to: '/map' })}
      onAnswer={(choiceId, reason) => void submit(choiceId, reason)}
    />
  )
}
