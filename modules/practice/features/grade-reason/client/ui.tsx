import type { JSX } from '@solidjs/web'

export type GradeReasonProps = { reason: string }

export const GradeReason = (props: GradeReasonProps): JSX.Element => (
  <section class="grading-card">
    <p>あなたの理由</p>
    <blockquote>{props.reason}</blockquote>
  </section>
)
