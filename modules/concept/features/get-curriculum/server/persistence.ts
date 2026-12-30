import { asc, eq } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import {
  curriculumAssociations,
  curriculumDocuments,
  curriculumItems,
  exams,
} from '#modules/concept/database/tables.ts'
import type { AnyD1Database } from 'drizzle-orm/d1'

export const readCurriculum = async (database: AnyD1Database, examId: string) => {
  const db = drizzle(database)
  const exam = await db.select({ id: exams.id }).from(exams).where(eq(exams.id, examId)).get()
  if (!exam) return undefined
  const document = await db
    .select({
      identifier: curriculumDocuments.identifier,
      title: curriculumDocuments.title,
      creator: curriculumDocuments.creator,
      version: curriculumDocuments.version,
    })
    .from(curriculumDocuments)
    .where(eq(curriculumDocuments.examId, examId))
    .get()
  if (!document) return { document: null, items: [], associations: [] }
  const [items, associations] = await Promise.all([
    db
      .select({
        identifier: curriculumItems.identifier,
        fullStatement: curriculumItems.fullStatement,
        itemType: curriculumItems.itemType,
        sortOrder: curriculumItems.sortOrder,
      })
      .from(curriculumItems)
      .where(eq(curriculumItems.documentId, document.identifier))
      .orderBy(asc(curriculumItems.sortOrder))
      .all(),
    db
      .select({
        identifier: curriculumAssociations.identifier,
        associationType: curriculumAssociations.associationType,
        originId: curriculumAssociations.originId,
        destinationId: curriculumAssociations.destinationId,
        notes: curriculumAssociations.notes,
        interpretation: curriculumAssociations.interpretation,
      })
      .from(curriculumAssociations)
      .where(eq(curriculumAssociations.documentId, document.identifier))
      .all(),
  ])
  return { document, items, associations }
}
