import { useNavigate } from '@tanstack/solid-router'
import { createEffect, Show } from 'solid-js'
import { GradeReason, Result } from '#modules/practice/client.ts'
import { usePractice } from '#apps/web/src/practice-context.tsx'

export const ResultRoute = () => {
  const navigate = useNavigate()
  const { question, answer } = usePractice()
  createEffect(
    () => answer.outcome(),
    (outcome) => {
      if (!outcome) void question.load().then(() => navigate({ to: '/quiz' }))
    },
  )
  const selectedLabel = () => question.question()?.choices.find((choice) => choice.id === answer.picked())?.label ?? ''
  const correctLabel = () =>
    question.question()?.choices.find((choice) => choice.id === answer.outcome()?.correctChoiceId)?.label ?? ''
  const next = async () => {
    answer.reset()
    await question.load(question.question()?.id)
    void navigate({ to: '/quiz' })
  }
  return (
    <Show when={answer.outcome()} fallback={<p class="status">問題を読み込んでいます…</p>}>
      {(outcome) => (
        <Result
          correct={outcome().correct}
          choice={selectedLabel()}
          correctChoice={correctLabel()}
          grading={<GradeReason reason={answer.reason()} />}
          explanation={outcome().explanation}
          onMap={() => void navigate({ to: '/map' })}
          onNext={() => void next()}
        />
      )}
    </Show>
  )
}
