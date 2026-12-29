import type { JSX } from '@solidjs/web'
import { Button } from '#platform/ui/button.tsx'
import { CheckIcon, CloseIcon, ChevronRightIcon } from '#platform/ui/icons.tsx'

export type ResultProps = {
  correct: boolean
  choice: string
  correctChoice: string
  grading: JSX.Element
  explanation: string
  onMap: () => void
  onNext: () => void
}

export const Result = (props: ResultProps): JSX.Element => (
  <main class="screen">
    <div class={`result-mark ${props.correct ? 'is-correct' : 'is-wrong'}`} aria-hidden="true">
      {props.correct ? <CheckIcon /> : <CloseIcon />}
    </div>
    <h1 class="result-title">{props.correct ? '正解' : '不正解'}</h1>
    <section class="answer-summary">
      <p>
        <span>あなたの回答</span>
        <strong>{props.choice}</strong>
      </p>
      <p>
        <span>正しい回答</span>
        <strong>{props.correctChoice}</strong>
      </p>
    </section>
    {props.grading}
    <section class="explanation">
      <h2>解説</h2>
      <p>{props.explanation}</p>
    </section>
    <button class="secondary-button" onClick={props.onMap}>
      分野を見る
    </button>
    <Button onClick={props.onNext}>
      次の問題へ <ChevronRightIcon />
    </Button>
  </main>
)
