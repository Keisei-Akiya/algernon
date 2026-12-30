import { loadCurriculum as requestCurriculum } from '#modules/concept/features/get-curriculum/client/api.ts'
import type { Curriculum } from '#modules/concept/features/get-curriculum/contract.ts'

export const loadCurriculum = (examId: string): Promise<Curriculum> => requestCurriculum(examId)
