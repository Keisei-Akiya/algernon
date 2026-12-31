import { and, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { curriculumAssociations, curriculumDocuments } from '#modules/concept/database/tables.ts'
import type { AnyD1Database } from 'drizzle-orm/d1'

export type AssociationInterpretationResult = 'saved' | 'not-found' | 'not-editable'

export const updateAssociationInterpretation = async (
  database: AnyD1Database,
  examId: string,
  associationId: string,
  interpretation: string,
): Promise<AssociationInterpretationResult> => {
  const db = drizzle(database)
  const association = await db
    .select({ identifier: curriculumAssociations.identifier, associationType: curriculumAssociations.associationType })
    .from(curriculumAssociations)
    .innerJoin(curriculumDocuments, eq(curriculumAssociations.documentId, curriculumDocuments.identifier))
    .where(and(eq(curriculumAssociations.identifier, associationId), eq(curriculumDocuments.examId, examId)))
    .get()
  if (!association) return 'not-found'
  if (association.associationType === 'isChildOf') return 'not-editable'
  await db
    .update(curriculumAssociations)
    .set({ interpretation })
    .where(eq(curriculumAssociations.identifier, associationId))
  return 'saved'
}
