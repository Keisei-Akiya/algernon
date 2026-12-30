import {
  loadCurriculum as requestCurriculum,
  saveAssociationInterpretation as requestSaveInterpretation,
} from '#modules/concept/features/get-curriculum/client/api.ts'
import type { Curriculum } from '#modules/concept/features/get-curriculum/contract.ts'

export const loadCurriculum = (examId: string): Promise<Curriculum> => requestCurriculum(examId)
export const saveInterpretation = requestSaveInterpretation
