import { describe, expect, it } from 'vitest'
import * as fc from 'fast-check'

import { scoreChoice } from '#modules/practice/features/submit-answer/server/rules.ts'

describe('scoreChoice', () => {
  it('rejects every choice owned by a different question', () => {
    fc.assert(
      fc.property(fc.string(), fc.string(), fc.boolean(), (questionId, ownerId, isCorrect) => {
        fc.pre(questionId !== ownerId)
        expect(scoreChoice(questionId, { questionId: ownerId, isCorrect })).toEqual({ accepted: false })
      }),
    )
  })

  it('returns correctness only for a choice owned by the requested question', () => {
    fc.assert(
      fc.property(fc.string(), fc.boolean(), (questionId, isCorrect) => {
        expect(scoreChoice(questionId, { questionId, isCorrect })).toEqual({ accepted: true, correct: isCorrect })
      }),
    )
  })
})
