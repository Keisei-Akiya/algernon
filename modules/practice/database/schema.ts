import { integer, sqliteTable, text } from 'drizzle-orm/sqlite-core'

export const questions = sqliteTable('questions', {
  id: text('id').primaryKey(),
  prompt: text('prompt').notNull(),
  explanation: text('explanation').notNull(),
})

export const choices = sqliteTable('choices', {
  id: text('id').primaryKey(),
  questionId: text('question_id')
    .notNull()
    .references(() => questions.id),
  label: text('label').notNull(),
  isCorrect: integer('is_correct', { mode: 'boolean' }).notNull(),
})
