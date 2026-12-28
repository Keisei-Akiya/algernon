import { data } from 'virtual:algernon-ontology'

export type Provider = (typeof data.providers)[number]
export type Exam = { provider: Provider; name: string; code?: string; sample: boolean }

export const providers = data.providers
export const exams: readonly Exam[] = data.exams.map(({ provider, label, code, sample }) => ({
  provider,
  name: label,
  ...(code ? { code } : {}),
  sample,
}))

export const filterExams = (items: readonly Exam[], provider: Provider | 'すべて', query: string): Exam[] => {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  return items.filter((exam) => {
    const matchesProvider = provider === 'すべて' || exam.provider === provider
    const searchableText = `${exam.provider} ${exam.code ?? ''} ${exam.name}`.toLocaleLowerCase()
    return matchesProvider && searchableText.includes(normalizedQuery)
  })
}
