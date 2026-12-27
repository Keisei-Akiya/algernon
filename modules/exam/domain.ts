export type Provider = 'Azure' | 'GitHub' | 'AWS' | 'IPA' | 'JDLA'

export type Exam = {
  provider: Provider
  name: string
  code?: string
  sample: boolean
}

export const providers: readonly Provider[] = ['Azure', 'GitHub', 'AWS', 'IPA', 'JDLA']

export const exams: readonly Exam[] = [
  { provider: 'Azure', code: 'AZ-900', name: 'Azure Fundamentals', sample: true },
  { provider: 'Azure', code: 'AZ-104', name: 'Azure Administrator', sample: false },
  { provider: 'Azure', code: 'AZ-305', name: 'Azure Solutions Architect Expert', sample: false },
  { provider: 'GitHub', code: 'GH-900', name: 'GitHub Foundations', sample: false },
  { provider: 'GitHub', code: 'GH-200', name: 'GitHub Actions', sample: false },
  { provider: 'GitHub', code: 'GH-300', name: 'GitHub Copilot', sample: false },
  { provider: 'AWS', name: 'Cloud Practitioner', sample: false },
  { provider: 'AWS', name: 'Solutions Architect Associate', sample: false },
  { provider: 'IPA', name: '基本情報技術者', sample: false },
  { provider: 'IPA', name: '情報処理安全確保支援士', sample: false },
  { provider: 'IPA', name: '高度情報技術（システム）', sample: false },
  { provider: 'IPA', name: '高度情報技術（データ・AI）', sample: false },
  { provider: 'IPA', name: '高度情報技術（マネジメント）', sample: false },
  { provider: 'JDLA', name: 'G検定', sample: false },
  { provider: 'JDLA', name: 'E資格', sample: false },
]

export const filterExams = (items: readonly Exam[], provider: Provider | 'すべて', query: string): Exam[] => {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  return items.filter((exam) => {
    const matchesProvider = provider === 'すべて' || exam.provider === provider
    const searchableText = `${exam.provider} ${exam.code ?? ''} ${exam.name}`.toLocaleLowerCase()
    return matchesProvider && searchableText.includes(normalizedQuery)
  })
}
