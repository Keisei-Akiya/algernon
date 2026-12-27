import type { JSX } from '@solidjs/web'
import { Button } from '#platform/ui/button.tsx'

export type ResultProps = {
  correct: boolean
  choice: string
  correctChoice: string
  reason: string
  explanation: string
  onMap: () => void
  onNext: () => void
}

export const Result = (props: ResultProps): JSX.Element => (
  <main class="screen">
    <p class="eyebrow">宅地建物取引士 / 結果</p>
    <div class={`result-mark ${props.correct ? 'is-correct' : 'is-wrong'}`} aria-hidden="true">
      {props.correct ? (
        <svg viewBox="0 0 24 24">
          <path d="m5 12 4 4L19 6" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24">
          <path d="m18 6-12 12M6 6l12 12" />
        </svg>
      )}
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
    <section class="grading-card">
      <p class="eyebrow">AI採点</p>
      <strong>AI採点は準備中（#36）</strong>
      <p>あなたの理由</p>
      <blockquote>{props.reason}</blockquote>
    </section>
    <section class="explanation">
      <h2>解説</h2>
      <p>{props.explanation}</p>
    </section>
    <button class="secondary-button" onClick={props.onMap}>
      マップで概念を見る
    </button>
    <Button onClick={props.onNext}>
      次の問題へ <span aria-hidden="true">→</span>
    </Button>
  </main>
)
