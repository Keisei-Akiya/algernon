import { asc } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/d1'
import { examFields, exams, fieldClosure, fields, providers } from '#modules/concept/database/tables.ts'
import type { AnyD1Database } from 'drizzle-orm/d1'

export const readCatalogRows = async (database: AnyD1Database) => {
  const db = drizzle(database)
  const [providerRows, fieldRows, closureRows, examRows, examFieldRows] = await Promise.all([
    db.select().from(providers).orderBy(asc(providers.sortOrder)).all(),
    db.select().from(fields).orderBy(asc(fields.sortOrder)).all(),
    db.select().from(fieldClosure).all(),
    db.select().from(exams).orderBy(asc(exams.sortOrder)).all(),
    db.select().from(examFields).all(),
  ])
  return { providerRows, fieldRows, closureRows, examRows, examFieldRows }
}
