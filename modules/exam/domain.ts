export type Provider = string
export type Exam = { id?: string; provider: Provider; name: string; code?: string; sample: boolean; acquired: boolean }

export const filterExams = (items: readonly Exam[], provider: Provider, query: string): Exam[] => {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  return items.filter((exam) => {
    const matchesProvider = provider === 'すべて' || exam.provider === provider
    const searchableText = `${exam.provider} ${exam.code ?? ''} ${exam.name}`.toLocaleLowerCase()
    return matchesProvider && searchableText.includes(normalizedQuery)
  })
}
