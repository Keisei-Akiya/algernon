import type { JSX } from '@solidjs/web'

export type GradeReasonProps = { reason: string }

export const GradeReason = (props: GradeReasonProps): JSX.Element => (
  <section class="grading-card">
    <strong>AI採点は準備中（#36）</strong>
    <p>あなたの理由</p>
    <blockquote>{props.reason}</blockquote>
  </section>
)
