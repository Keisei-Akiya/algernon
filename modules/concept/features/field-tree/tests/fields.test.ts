import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { buildFieldClosure } from '#modules/concept/database/field-closure.ts'

const migrationDirectory = new URL('../../../../../modules/practice/database/migrations/', import.meta.url)
const migrations = ['0000_init.sql', '0001_catalog.sql', '0002_business_field.sql', '0003_architecture_devops.sql'].map(
  (name) => readFileSync(new URL(name, migrationDirectory), 'utf8'),
)
const links = [
  { id: '情報技術' },
  { id: 'ビジネス' },
  { id: 'マネジメント', parent: 'ビジネス' },
  { id: '会計', parent: 'ビジネス' },
  { id: '金融', parent: 'ビジネス' },
  { id: '基礎', parent: '情報技術' },
  { id: '開発', parent: '情報技術' },
  { id: 'アーキテクチャ', parent: '情報技術' },
  { id: 'DevOps', parent: '開発' },
  { id: 'インフラ', parent: '情報技術' },
  { id: 'データ・AI', parent: '情報技術' },
  { id: 'セキュリティ', parent: '情報技術' },
  { id: 'ネットワーク', parent: 'インフラ' },
  { id: '機械学習', parent: 'データ・AI' },
  { id: 'アクセス管理', parent: 'セキュリティ' },
]

const key = (row: object) => JSON.stringify(row, ['ancestorId', 'descendantId', 'depth'])

describe('field closure and seeded catalog', () => {
  it('builds self, parent, and ancestor rows and rejects cycles', () => {
    expect(buildFieldClosure([{ id: 'a' }, { id: 'b', parent: 'a' }, { id: 'c', parent: 'b' }])).toEqual([
      { ancestorId: 'a', descendantId: 'a', depth: 0 },
      { ancestorId: 'b', descendantId: 'b', depth: 0 },
      { ancestorId: 'a', descendantId: 'b', depth: 1 },
      { ancestorId: 'c', descendantId: 'c', depth: 0 },
      { ancestorId: 'b', descendantId: 'c', depth: 1 },
      { ancestorId: 'a', descendantId: 'c', depth: 2 },
    ])
    expect(() =>
      buildFieldClosure([
        { id: 'a', parent: 'b' },
        { id: 'b', parent: 'a' },
      ]),
    ).toThrow('cycle')
    expect(() => buildFieldClosure([{ id: 'a', parent: 'missing' }])).toThrow('Unknown parent')
  })

  it('seeds the complete public catalog with closure rows matching parent links', () => {
    const db = new DatabaseSync(':memory:')
    try {
      for (const migration of migrations)
        for (const statement of migration.split('--> statement-breakpoint').map((part) => part.trim()))
          if (statement) db.exec(statement)
      const actual = db
        .prepare('SELECT ancestor_id AS ancestorId, descendant_id AS descendantId, depth FROM field_closure')
        .all()
        .map((row) => key(row))
      assert.deepEqual(actual.toSorted(), buildFieldClosure(links).map(key).toSorted())
      expect(db.prepare('SELECT COUNT(*) AS count FROM providers').get()).toEqual({ count: 8 })
      expect(db.prepare('SELECT COUNT(*) AS count FROM fields').get()).toEqual({ count: 15 })
      expect(db.prepare('SELECT COUNT(*) AS count FROM exams').get()).toEqual({ count: 24 })
      expect(db.prepare('SELECT COUNT(*) AS count FROM exams WHERE acquired <> 0').get()).toEqual({ count: 0 })
      expect(
        db
          .prepare("SELECT field_id FROM exam_fields WHERE exam_id = 'gh-200'")
          .all()
          .map((row) => ({ ...row })),
      ).toEqual([{ field_id: 'DevOps' }])
      expect(db.prepare("SELECT is_sample FROM exams WHERE id = 'az-900'").get()).toEqual({ is_sample: 1 })
      expect(db.prepare("SELECT COUNT(*) AS count FROM exam_fields WHERE exam_id = 'ai-200'").get()).toEqual({
        count: 2,
      })
    } finally {
      db.close()
    }
  })
})
