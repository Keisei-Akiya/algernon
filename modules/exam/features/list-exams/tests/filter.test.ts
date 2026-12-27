import { describe, expect, it } from 'vitest'
import { exams, filterExams } from '#modules/exam/domain.ts'

describe('filterExams', () => {
  it('filters by provider and matches names or codes without case sensitivity', () => {
    expect(filterExams(exams, 'Azure', 'az-9').map((exam) => exam.code)).toEqual(['AZ-900'])
    expect(filterExams(exams, 'GitHub', 'COPILOT').map((exam) => exam.code)).toEqual(['GH-300'])
    expect(filterExams(exams, 'すべて', 'aws').map((exam) => exam.name)).toEqual([
      'Cloud Practitioner',
      'Solutions Architect Associate',
    ])
  })

  it('keeps provider filtering and search combined and returns no unrelated exams', () => {
    expect(filterExams(exams, 'IPA', 'AI').map((exam) => exam.name)).toEqual(['高度情報技術（データ・AI）'])
    expect(filterExams(exams, 'AWS', 'AZ-900')).toEqual([])
    expect(filterExams(exams, 'すべて', '宅建')).toEqual([])
  })
})
