import { createRootRoute, createRoute, createRouter, RouterProvider, useNavigate } from '@tanstack/solid-router'
import { createSignal, Show } from 'solid-js'
import { ConceptMap } from '#modules/concept/client.ts'
import { ExamList } from '#modules/exam/client.ts'
import { Quiz, Result, type Question } from '#modules/practice/client.ts'

type Outcome = { correct: boolean; explanation: string; correctChoiceId: string }
type ScreenPath = '/' | '/map' | '/quiz' | '/result'
const routePath = (path: string): ScreenPath => (path === '/map' || path === '/quiz' || path === '/result' ? path : '/')

const isQuestion = (value: unknown): value is Question =>
  typeof value === 'object' &&
  value !== null &&
  'id' in value &&
  typeof value.id === 'string' &&
  'prompt' in value &&
  typeof value.prompt === 'string' &&
  'choices' in value &&
  Array.isArray(value.choices) &&
  value.choices.every(
    (choice: unknown) =>
      typeof choice === 'object' &&
      choice !== null &&
      'id' in choice &&
      typeof choice.id === 'string' &&
      'label' in choice &&
      typeof choice.label === 'string',
  )
const isOutcome = (value: unknown): value is Outcome =>
  typeof value === 'object' &&
  value !== null &&
  'correct' in value &&
  typeof value.correct === 'boolean' &&
  'explanation' in value &&
  typeof value.explanation === 'string' &&
  'correctChoiceId' in value &&
  typeof value.correctChoiceId === 'string'

const AppView = () => {
  const routerNavigate = useNavigate()
  const [screen, setScreen] = createSignal(routePath(window.location.pathname))
  const [question, setQuestion] = createSignal<Question>()
  const [outcome, setOutcome] = createSignal<Outcome>()
  const [picked, setPicked] = createSignal('')
  const [reason, setReason] = createSignal('')
  const [loading, setLoading] = createSignal(false)
  const [error, setError] = createSignal('')
  const navigate = (path: ScreenPath) => {
    void routerNavigate({ to: path })
    setScreen(path)
  }
  window.addEventListener('popstate', () => setScreen(routePath(window.location.pathname)))
  const loadQuestion = async (after?: string) => {
    setLoading(true)
    setError('')
    try {
      const response = await fetch(`/api/questions/current${after ? `?after=${encodeURIComponent(after)}` : ''}`)
      if (!response.ok) throw new Error('問題を読み込めませんでした。時間をおいて再度お試しください。')
      const payload: unknown = await response.json()
      if (!isQuestion(payload)) throw new Error('問題の形式を読み取れませんでした。')
      setQuestion(payload)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '問題を読み込めませんでした。')
      setQuestion(undefined)
    } finally {
      setLoading(false)
    }
  }
  const openQuiz = () => {
    navigate('/quiz')
    void loadQuestion()
  }
  const submitAnswer = async (choiceId: string, answerReason: string) => {
    const current = question()
    if (!current) return
    setPicked(choiceId)
    setReason(answerReason)
    setLoading(true)
    try {
      const response = await fetch(`/api/questions/${encodeURIComponent(current.id)}/answer`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ choiceId }),
      })
      if (!response.ok) throw new Error('回答を確認できませんでした。もう一度お試しください。')
      const payload: unknown = await response.json()
      if (!isOutcome(payload)) throw new Error('回答結果の形式を読み取れませんでした。')
      setOutcome(payload)
      localStorage.setItem('algernon:last-question', current.id)
      navigate('/result')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '回答を確認できませんでした。')
    } finally {
      setLoading(false)
    }
  }
  const selectedLabel = () => question()?.choices.find((choice) => choice.id === picked())?.label ?? ''
  const correctLabel = () => question()?.choices.find((choice) => choice.id === outcome()?.correctChoiceId)?.label ?? ''
  const resume = () => {
    const lastQuestion = localStorage.getItem('algernon:last-question')
    if (lastQuestion) {
      navigate('/quiz')
      void loadQuestion(lastQuestion)
    } else {
      navigate('/map')
    }
  }
  const goNext = () => {
    void loadQuestion(question()?.id).then(() => navigate('/quiz'))
  }

  return (
    <div class="app-shell">
      <header class="topbar">
        <a
          href="/"
          class="brand"
          onClick={(event) => {
            event.preventDefault()
            navigate('/')
          }}
        >
          algernon<span>学びを、つなげる。</span>
        </a>
        <span class="topbar-mark">宅地建物取引士</span>
      </header>
      <Show when={screen() === '/'}>
        <ExamList
          hasLastPosition={Boolean(localStorage.getItem('algernon:last-question'))}
          onOpen={() => navigate('/map')}
          onResume={resume}
        />
      </Show>
      <Show when={screen() === '/map'}>
        <ConceptMap onBack={() => navigate('/')} onQuiz={openQuiz} onAll={openQuiz} />
      </Show>
      <Show when={screen() === '/quiz'}>
        <Quiz
          question={question()}
          loading={loading()}
          error={error()}
          onBack={() => navigate('/map')}
          onAnswer={(choiceId, answerReason) => void submitAnswer(choiceId, answerReason)}
        />
      </Show>
      <Show when={screen() === '/result' && outcome()}>
        <Result
          correct={outcome()?.correct ?? false}
          choice={selectedLabel()}
          correctChoice={correctLabel()}
          reason={reason()}
          explanation={outcome()?.explanation ?? ''}
          onMap={() => navigate('/map')}
          onNext={goNext}
        />
      </Show>
      <footer class="footer">学びのつながりを、ひとつずつ。</footer>
    </div>
  )
}

const rootRoute = createRootRoute({ component: AppView })
const screenRoutes = (['/', '/map', '/quiz', '/result'] as const).map((path) =>
  createRoute({ getParentRoute: () => rootRoute, path, component: () => null }),
)
const router = createRouter({ routeTree: rootRoute.addChildren(screenRoutes) })

export const App = () => <RouterProvider router={router} />
