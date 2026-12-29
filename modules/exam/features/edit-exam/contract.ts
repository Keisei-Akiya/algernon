import * as v from 'valibot'
import type { AnyD1Database } from 'drizzle-orm/d1'
export type ExamBindings = { DB?: AnyD1Database }
export const examWriteSchema = v.object({
  providerId: v.pipe(v.string(), v.minLength(1)),
  name: v.pipe(v.string(), v.trim(), v.minLength(1), v.maxLength(200)),
  code: v.optional(v.pipe(v.string(), v.trim(), v.maxLength(100))),
  fields: v.pipe(v.array(v.pipe(v.string(), v.minLength(1))), v.maxLength(100)),
  acquired: v.boolean(),
})

export type ExamWrite = v.InferOutput<typeof examWriteSchema>
