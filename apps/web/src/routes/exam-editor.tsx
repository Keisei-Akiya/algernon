import { useNavigate, useParams } from '@tanstack/solid-router'
import { ExamEditor } from '#modules/exam/client.ts'

export const ExamEditorRoute = () => {
  const params = useParams({ from: '/exams/$examId' })
  const navigate = useNavigate()
  return (
    <ExamEditor
      examId={params().examId}
      initialField={sessionStorage.getItem('algernon-selected-field') ?? undefined}
      onBack={() => void navigate({ to: '/' })}
      onSaved={() => void navigate({ to: '/' })}
    />
  )
}

export const NewExamRoute = () => {
  const navigate = useNavigate()
  return (
    <ExamEditor
      initialField={sessionStorage.getItem('algernon-selected-field') ?? undefined}
      onBack={() => void navigate({ to: '/' })}
      onSaved={() => void navigate({ to: '/' })}
    />
  )
}
