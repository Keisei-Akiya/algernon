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

export const curriculumDocuments = sqliteTable('curriculum_documents', {
  identifier: text('identifier').primaryKey(),
  examId: text('exam_id')
    .notNull()
    .unique()
    .references(() => exams.id),
  title: text('title').notNull(),
  creator: text('creator').notNull(),
  version: text('version').notNull(),
})

export const curriculumItems = sqliteTable('curriculum_items', {
  identifier: text('identifier').primaryKey(),
  documentId: text('document_id')
    .notNull()
    .references(() => curriculumDocuments.identifier),
  fullStatement: text('full_statement').notNull(),
  itemType: text('item_type', { enum: ['分野', '項目', '小項目'] }).notNull(),
  sortOrder: integer('sort_order').notNull(),
})

export const curriculumAssociations = sqliteTable('curriculum_associations', {
  identifier: text('identifier').primaryKey(),
  documentId: text('document_id')
    .notNull()
    .references(() => curriculumDocuments.identifier),
  associationType: text('association_type', { enum: ['isChildOf', 'isPartOf', 'precedes', 'isRelatedTo'] }).notNull(),
  originId: text('origin_id')
    .notNull()
    .references(() => curriculumItems.identifier),
  destinationId: text('destination_id')
    .notNull()
    .references(() => curriculumItems.identifier),
  notes: text('notes').notNull(),
  interpretation: text('interpretation').notNull().default(''),
})
