import type { AnyD1Database } from 'drizzle-orm/d1'
import { readCurriculum } from '#modules/concept/features/get-curriculum/server/persistence.ts'

export const getCurriculum = (database: AnyD1Database, examId: string) => readCurriculum(database, examId)
