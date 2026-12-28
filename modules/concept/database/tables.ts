import { integer, primaryKey, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const providers = sqliteTable('providers', {
  id: text('id').primaryKey(),
  name: text('name').notNull().unique(),
  sortOrder: integer('sort_order').notNull(),
})

export const fields = sqliteTable('fields', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  sortOrder: integer('sort_order').notNull(),
})

export const fieldClosure = sqliteTable(
  'field_closure',
  {
    ancestorId: text('ancestor_id')
      .notNull()
      .references(() => fields.id),
    descendantId: text('descendant_id')
      .notNull()
      .references(() => fields.id),
    depth: integer('depth').notNull(),
  },
  (table) => [primaryKey({ columns: [table.ancestorId, table.descendantId] })],
)

export const exams = sqliteTable('exams', {
  id: text('id').primaryKey(),
  providerId: text('provider_id')
    .notNull()
    .references(() => providers.id),
  code: text('code'),
  name: text('name').notNull(),
  isSample: integer('is_sample', { mode: 'boolean' }).notNull().default(false),
  acquired: integer('acquired', { mode: 'boolean' }).notNull().default(false),
  sortOrder: integer('sort_order').notNull(),
})

export const examFields = sqliteTable(
  'exam_fields',
  {
    examId: text('exam_id')
      .notNull()
      .references(() => exams.id),
    fieldId: text('field_id')
      .notNull()
      .references(() => fields.id),
  },
  (table) => [primaryKey({ columns: [table.examId, table.fieldId] })],
)
