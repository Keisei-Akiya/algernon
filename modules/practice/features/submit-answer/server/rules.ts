export type Choice = { questionId: string; isCorrect: boolean }
export type Score = { accepted: true; correct: boolean } | { accepted: false }

export const scoreChoice = (questionId: string, choice: Choice | undefined): Score =>
  choice === undefined || choice.questionId !== questionId
    ? { accepted: false }
    : { accepted: true, correct: choice.isCorrect }
