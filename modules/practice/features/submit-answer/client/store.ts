import { createSignal } from 'solid-js'

import { submitAnswer } from '#modules/practice/features/submit-answer/client/api.ts'
import type { AnswerResponse } from '#modules/practice/features/submit-answer/contract.ts'

export const createAnswerStore = () => {
  const [outcome, setOutcome] = createSignal<AnswerResponse>()
  const [picked, setPicked] = createSignal('')
  const [reason, setReason] = createSignal('')
  const [error, setError] = createSignal('')
  const [loading, setLoading] = createSignal(false)

  const reset = (): void => {
    setOutcome(undefined)
    setPicked('')
    setReason('')
    setError('')
  }

  const submit = async (questionId: string, choiceId: string, answerReason: string): Promise<void> => {
    setPicked(choiceId)
    setReason(answerReason)
    setError('')
    setLoading(true)
    try {
      setOutcome(await submitAnswer(questionId, choiceId))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '回答を確認できませんでした。')
    } finally {
      setLoading(false)
    }
  }

  return { outcome, picked, reason, error, loading, submit, reset }
}
