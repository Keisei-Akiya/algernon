import { useNavigate, useParams } from '@tanstack/solid-router'
import { ExamEditor } from '#modules/exam/client.ts'

export const ExamEditorRoute = () => {
  const params = useParams({ from: '/exams/$examId/edit' })
  const navigate = useNavigate()
  return (
    <ExamEditor
      examId={params().examId}
      initialField={sessionStorage.getItem('algernon-selected-field') ?? undefined}
      onBack={() => void navigate({ to: '/exams/$examId', params: { examId: params().examId } })}
      onSaved={() => void navigate({ to: '/exams/$examId', params: { examId: params().examId } })}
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
