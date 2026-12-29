import type { JSX } from '@solidjs/web'
import { createContext, useContext } from 'solid-js'
import { createAnswerStore, createQuestionStore } from '#modules/practice/client.ts'

const PracticeContext = createContext<{
  question: ReturnType<typeof createQuestionStore>
  answer: ReturnType<typeof createAnswerStore>
}>()

export const PracticeProvider = (props: { children: JSX.Element }): JSX.Element => (
  <PracticeContext value={{ question: createQuestionStore(), answer: createAnswerStore() }}>
    {props.children}
  </PracticeContext>
)

export const usePractice = () => useContext(PracticeContext)
