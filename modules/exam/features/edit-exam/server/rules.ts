export type ExamWrite = {
  providerId: string
  name: string
  code?: string | undefined
  fields: string[]
  acquired: boolean
}
