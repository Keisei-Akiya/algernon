import * as v from 'valibot'

import { questionSchema, type Question } from '#modules/practice/features/get-question/contract.ts'

export const getQuestion = async (after?: string): Promise<Question> => {
  const response = await fetch(`/api/questions/current${after ? `?after=${encodeURIComponent(after)}` : ''}`)
  if (!response.ok) throw new Error('問題を読み込めませんでした。時間をおいて再度お試しください。')
  const parsed = v.safeParse(questionSchema, await response.json())
  if (!parsed.success) throw new Error('問題の形式を読み取れませんでした。')
  return parsed.output
}
