import * as v from 'valibot'

export const answerRequestSchema = v.object({ choiceId: v.pipe(v.string(), v.minLength(1)) })
export const answerResponseSchema = v.object({
  correct: v.boolean(),
  explanation: v.string(),
  correctChoiceId: v.string(),
})
export type AnswerResponse = v.InferOutput<typeof answerResponseSchema>
