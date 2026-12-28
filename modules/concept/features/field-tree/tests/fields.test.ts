import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { exams, examsUnderField, fields } from '#modules/concept/domain.ts'
import { convertOntology } from '@tooling/exam-ontology.ts'

const ontology = readFileSync(new URL('../../../../../ontology.ttl', import.meta.url), 'utf8')
const base =
  '@prefix : <https://algernon.example/ontology#> . @prefix owl: <http://www.w3.org/2002/07/owl#> . @prefix rdfs: <http://www.w3.org/2000/01/rdf-schema#> . :provider a owl:AnnotationProperty . :sample a owl:DatatypeProperty . :ExamProvider a rdfs:Class . :providerAzure a owl:NamedIndividual , :ExamProvider ; rdfs:label "Azure"@en . '
const makeExam = (extra: string) => `${base} :item a owl:NamedIndividual ; ${extra} .`

describe('learning field ontology', () => {
  it('converts exam metadata and field hierarchy from ontology.ttl', () => {
    const data = convertOntology(ontology)
    expect(data.exams).toHaveLength(19)
    expect(data.exams.map(({ label }) => label)).toEqual([
      'Azure Fundamentals',
      'Azure AI Apps and Agents Developer',
      'Azure AI Cloud Developer',
      'Azure Administrator',
      'Azure Solutions Architect Expert',
      'Azure Network Engineer',
      'GitHub Foundations',
      'GitHub Actions',
      'GitHub Copilot',
      'GitHub Agentic AI Developer',
      'Cloud Practitioner',
      'Solutions Architect Associate',
      '基本情報技術者',
      '情報処理安全確保支援士',
      '高度情報技術（システム）',
      '高度情報技術（データ・AI）',
      '高度情報技術（マネジメント）',
      'G検定',
      'E資格',
    ])
    expect(data.exams.find(({ id }) => id === 'AZ-900')?.fields).toEqual(['基礎'])
    expect(data.exams.find(({ id }) => id === 'AI-200')?.fields).toEqual(['開発', 'データ・AI'])
    expect(data.exams.find(({ id }) => id === 'AZ-104')?.fields).toEqual(['インフラ', 'アクセス管理'])
    expect(data.exams.find(({ id }) => id === 'AZ-700')?.fields).toEqual(['ネットワーク'])
    expect(data.exams.find(({ id }) => id === '支援士')?.fields).toEqual(['セキュリティ'])
    expect(data.exams.find(({ id }) => id === 'G検定')?.fields).toEqual(['機械学習'])
    expect(fields).toEqual(data.fields)
    expect(exams).toEqual(
      data.exams.map(({ id, label, code, fields: examFields }) => ({ id, label: code ?? label, fields: examFields })),
    )
    expect(exams.find(({ id }) => id === 'AZ-104')?.label).toBe('AZ-104')
    expect(exams.find(({ id }) => id === '支援士')?.label).toBe('情報処理安全確保支援士')
  })

  it('keeps providers in ontology declaration order', () => {
    expect(convertOntology(ontology).providers).toEqual(['Azure', 'GitHub', 'AWS', 'IPA', 'JDLA'])
  })

  it('accepts a provider declared in the ontology without converter changes', () => {
    const expanded = `${base} :providerNew a owl:NamedIndividual , :ExamProvider ; rdfs:label "New"@en . :item a owl:NamedIndividual ; rdfs:label "Item" ; :provider :providerNew ; :sample false .`
    expect(convertOntology(expanded).providers).toEqual(['Azure', 'New'])
  })

  it('rejects missing labels and providers, unknown providers and fields, and subclass cycles', () => {
    expect(() => convertOntology(makeExam(':provider :providerAzure ; :sample false'))).toThrow(
      'exam item is missing rdfs:label',
    )
    expect(() => convertOntology(makeExam('rdfs:label "Item" ; :sample false'))).toThrow(
      'exam item is missing provider',
    )
    expect(() => convertOntology(makeExam('rdfs:label "Item" ; :provider :other ; :sample false'))).toThrow(
      'unknown provider other',
    )
    expect(() =>
      convertOntology(
        `${base} :item a owl:NamedIndividual , :missing ; rdfs:label "Item" ; :provider :providerAzure ; :sample false .`,
      ),
    ).toThrow('unknown field missing')
    expect(() =>
      convertOntology(
        `${base} :a a owl:Class ; rdfs:subClassOf :b ; rdfs:label "A" . :b a owl:Class ; rdfs:subClassOf :a ; rdfs:label "B" .`,
      ),
    ).toThrow('subclass cycle')
  })

  it('returns exams under a field and its descendants once each', () => {
    expect(examsUnderField('基礎').map(({ id }) => id)).toEqual(['AZ-900', 'AWSCloudPractitioner', '基本情報'])
    expect(examsUnderField('マネジメント').map(({ id }) => id)).toEqual(['高度情報マネジメント'])
    expect(examsUnderField('開発').map(({ id }) => id)).toEqual([
      'AI-200',
      'GH-900',
      'GH-200',
      'GH-300',
      'GH-600',
      '高度情報システム',
    ])
    expect(examsUnderField('インフラ').map(({ id }) => id)).toEqual([
      'AZ-104',
      'AZ-305',
      'AZ-700',
      'AWSSolutionsArchitectAssociate',
      '高度情報システム',
    ])
    expect(examsUnderField('ネットワーク').map(({ id }) => id)).toEqual(['AZ-700'])
    expect(examsUnderField('データ・AI').map(({ id }) => id)).toEqual([
      'AI-103',
      'AI-200',
      'GH-300',
      'GH-600',
      '高度情報データAI',
      'G検定',
      'E資格',
    ])
    expect(examsUnderField('セキュリティ').map(({ id }) => id)).toEqual(['AZ-104', '支援士'])
    expect(examsUnderField('アクセス管理').map(({ id }) => id)).toEqual(['AZ-104'])
    expect(new Set(examsUnderField('情報技術').map(({ id }) => id)).size).toBe(examsUnderField('情報技術').length)
    assert.deepEqual(
      examsUnderField('未定義').map((exam) => exam.id),
      [],
    )
  })
})
