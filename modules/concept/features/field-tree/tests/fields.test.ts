import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { exams, examsUnderField, fields } from '#modules/concept/domain.ts'

const ontology = readFileSync(resolve(process.cwd(), 'ontology.ttl'), 'utf8')
const classRows = [
  ...ontology.matchAll(/:([^\s]+) a owl:Class ;\s+(?:rdfs:subClassOf :([^\s;]+) ;\s+)?rdfs:label "([^"]+)"@ja \./g),
]
const individualRows = [
  ...ontology.matchAll(/:([^\s]+) a owl:NamedIndividual , ([^;]+);\s+rdfs:label "([^"]+)"@ja \./g),
]

const ontologyFields = classRows.map(([, id, parent, label]) => ({ id, label, parent: parent ?? undefined }))
const ontologyExams = individualRows.map(([, id, types, label]) => ({
  id,
  label,
  fields: types?.split(',').map((type) => type.trim().slice(1)) ?? [],
}))

describe('learning field ontology', () => {
  it('matches the classes, subclass hierarchy, and exam types in ontology.ttl', () => {
    expect(fields).toEqual(ontologyFields)
    expect(exams).toEqual(ontologyExams)
  })

  it('returns exams under a field and its descendants once each', () => {
    expect(examsUnderField('クラウド').map((exam) => exam.id)).toEqual(['AZ-900', 'AZ-104'])
    expect(examsUnderField('情報技術').map((exam) => exam.id)).toEqual(['AZ-900', 'AZ-104', '支援士', 'G検定'])
    expect(examsUnderField('アクセス管理').map((exam) => exam.id)).toEqual(['AZ-104'])
    expect(new Set(examsUnderField('情報技術').map((exam) => exam.id)).size).toBe(examsUnderField('情報技術').length)
    assert.deepEqual(
      examsUnderField('未定義').map((exam) => exam.id),
      [],
    )
  })
})
