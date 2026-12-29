import { createSignal } from 'solid-js'

import { getQuestion } from '#modules/practice/features/get-question/client/api.ts'
import type { Question } from '#modules/practice/features/get-question/contract.ts'

const lastQuestionKey = 'algernon:last-question'

export const getLastQuestion = (): string | null => localStorage.getItem(lastQuestionKey)
export const rememberQuestion = (questionId: string): void => localStorage.setItem(lastQuestionKey, questionId)

export const createQuestionStore = () => {
  const [question, setQuestion] = createSignal<Question>()
  const [loading, setLoading] = createSignal(false)
  const [error, setError] = createSignal('')

  const load = async (after?: string): Promise<void> => {
    setLoading(true)
    setError('')
    try {
      setQuestion(await getQuestion(after))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '問題を読み込めませんでした。')
      setQuestion(undefined)
    } finally {
      setLoading(false)
    }
  }

  return { question, loading, error, load }
}
