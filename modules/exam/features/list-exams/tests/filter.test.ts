import { describe, expect, it } from 'vitest'
import { filterExams, type Exam } from '#modules/exam/domain.ts'

const exams: readonly Exam[] = [
  { provider: 'Northwind', code: 'NW-101', name: 'Sample Cloud Basics', sample: true, acquired: false },
  { provider: 'Fabrikam', code: 'FB-300', name: 'Sample Copilot', sample: false, acquired: false },
  { provider: 'Contoso', name: 'Sample Practitioner', sample: false, acquired: false },
  { provider: 'Contoso', name: 'Sample Architect', sample: false, acquired: false },
  { provider: 'Example Institute', name: 'Sample Data AI', sample: false, acquired: false },
]

describe('filterExams', () => {
  it('filters by provider and matches names or codes without case sensitivity', () => {
    expect(filterExams(exams, 'Northwind', 'nw-1').map((exam) => exam.code)).toEqual(['NW-101'])
    expect(filterExams(exams, 'Fabrikam', 'COPILOT').map((exam) => exam.code)).toEqual(['FB-300'])
    expect(filterExams(exams, 'すべて', 'contoso').map((exam) => exam.name)).toEqual([
      'Sample Practitioner',
      'Sample Architect',
    ])
  })

  it('keeps provider filtering and search combined', () => {
    expect(filterExams(exams, 'Example Institute', 'AI').map((exam) => exam.name)).toEqual(['Sample Data AI'])
    expect(filterExams(exams, 'Contoso', 'NW-101')).toEqual([])
    expect(filterExams(exams, 'すべて', 'unmatched')).toEqual([])
  })
})
