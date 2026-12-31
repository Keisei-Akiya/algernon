import * as v from 'valibot'
import type { AnyD1Database } from 'drizzle-orm/d1'

export type AssociationInterpretationBindings = { DB?: AnyD1Database }
export const associationInterpretationSchema = v.object({
  interpretation: v.pipe(v.string(), v.trim(), v.maxLength(500)),
})
