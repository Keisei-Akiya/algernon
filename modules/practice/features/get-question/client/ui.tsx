import type { JSX } from '@solidjs/web'
import { createSignal, For, Show } from 'solid-js'
import { Button } from '#platform/ui/button.tsx'
import { ChevronLeftIcon, ChevronRightIcon } from '#platform/ui/icons.tsx'
import type { Question } from '#modules/practice/features/get-question/contract.ts'

export type QuizProps = {
  question: Question | undefined
  loading: boolean
  error: string
  onBack: () => void
  onAnswer: (choiceId: string, reason: string) => void
}

export const Quiz = (props: QuizProps): JSX.Element => {
  const [choiceId, setChoiceId] = createSignal('')
  const [reason, setReason] = createSignal('')
  return (
    <main class="screen">
      <button class="text-button" onClick={props.onBack}>
        <ChevronLeftIcon /> マップ
      </button>
      <Show when={!props.loading} fallback={<p class="status">問題を読み込んでいます…</p>}>
        <Show
          when={props.question}
          fallback={
            <p class="error" role="alert">
              {props.error || '問題を表示できません。時間をおいて再度お試しください。'}
            </p>
          }
        >
          {(question) => (
            <>
              <p class="question-count">問題 1</p>
              <h1 class="question-title">{question().prompt}</h1>
              <fieldset class="choices">
                <legend>回答を選択</legend>
                <For each={question().choices}>
                  {(choice, index) => (
                    <label class={`choice ${choiceId() === choice.id ? 'selected' : ''}`}>
                      <input
                        type="radio"
                        name="choice"
                        value={choice.id}
                        checked={choiceId() === choice.id}
                        onChange={() => setChoiceId(choice.id)}
                      />
                      <span class="choice-index">{String.fromCharCode(65 + index())}</span>
                      <span>{choice.label}</span>
                    </label>
                  )}
                </For>
              </fieldset>
              <label class="reason-label" for="reason">
                そう選んだ理由（必須）
              </label>
              <textarea
                id="reason"
                rows="4"
                value={reason()}
                onInput={(event) => setReason(event.currentTarget.value)}
                placeholder="考えたことを書いてみましょう"
              />
              <Button disabled={!choiceId() || !reason().trim()} onClick={() => props.onAnswer(choiceId(), reason())}>
                回答する <ChevronRightIcon />
              </Button>
            </>
          )}
        </Show>
      </Show>
    </main>
  )
}
