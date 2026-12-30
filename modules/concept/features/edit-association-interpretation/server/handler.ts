import { updateAssociationInterpretation } from '#modules/concept/features/edit-association-interpretation/server/persistence.ts'
import type { AnyD1Database } from 'drizzle-orm/d1'

export const saveAssociationInterpretation = (
  database: AnyD1Database,
  examId: string,
  associationId: string,
  interpretation: string,
) => updateAssociationInterpretation(database, examId, associationId, interpretation)
