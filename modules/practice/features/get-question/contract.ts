import * as v from 'valibot'

export const questionSchema = v.object({
  id: v.string(),
  prompt: v.string(),
  choices: v.array(v.object({ id: v.string(), label: v.string() })),
})
export type Question = v.InferOutput<typeof questionSchema>
