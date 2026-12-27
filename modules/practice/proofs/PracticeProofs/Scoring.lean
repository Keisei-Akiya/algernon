inductive Score where
  | rejected
  | accepted (correct : Bool)
  deriving DecidableEq, Repr

def scoreChoice (requestedQuestion choiceQuestion : String) (isCorrect : Bool) : Score :=
  if requestedQuestion = choiceQuestion then .accepted isCorrect else .rejected

theorem unrelated_choice_is_rejected (requestedQuestion choiceQuestion : String) (isCorrect : Bool)
    (different : requestedQuestion ≠ choiceQuestion) :
    scoreChoice requestedQuestion choiceQuestion isCorrect = .rejected := by
  simp [scoreChoice, different]

theorem matching_choice_preserves_correctness (question : String) (isCorrect : Bool) :
    scoreChoice question question isCorrect = .accepted isCorrect := by
  simp [scoreChoice]
