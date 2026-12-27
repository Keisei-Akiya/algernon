import type { JSX } from '@solidjs/web'

export type ExamListProps = {
  onOpen: () => void
  onResume: () => void
  hasLastPosition: boolean
}

export const ExamList = (props: ExamListProps): JSX.Element => (
  <main class="screen">
    <p class="eyebrow">ALGERNON / 学習をはじめる</p>
    <h1>学習対象</h1>
    <p class="intro">学びたい資格を選んでください。</p>
    <button class="exam-card featured" onClick={props.onOpen}>
      <span class="card-kicker">資格試験</span>
      <strong>宅地建物取引士</strong>
      <span class="exam-meta">概念 42　·　問題 180</span>
      <span class="card-link">
        概念マップを見る <span aria-hidden="true">→</span>
      </span>
    </button>
    {props.hasLastPosition && (
      <button class="resume" onClick={props.onResume}>
        前回の続きから
      </button>
    )}
    <section class="exam-card unavailable" aria-label="司法書士（準備中）">
      <span class="card-kicker">資格試験</span>
      <strong>司法書士</strong>
      <span class="exam-meta">（準備中）</span>
    </section>
    <section class="exam-card unavailable" aria-label="行政書士（準備中）">
      <span class="card-kicker">資格試験</span>
      <strong>行政書士</strong>
      <span class="exam-meta">（準備中）</span>
    </section>
  </main>
)
