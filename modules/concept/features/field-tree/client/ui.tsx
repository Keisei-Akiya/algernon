import type { JSX } from '@solidjs/web'
import { createSignal, For } from 'solid-js'
import { Button } from '#platform/ui/button.tsx'
import { ChevronLeftIcon } from '#platform/ui/icons.tsx'
import { examsUnderField, fields } from '#modules/concept/domain.ts'

export type FieldTreeProps = { onAll: () => void; onBack: () => void }

const childrenOf = (parent: string): typeof fields => fields.filter((field) => field.parent === parent)

export const FieldTree = (props: FieldTreeProps): JSX.Element => {
  const [selected, setSelected] = createSignal('クラウド')
  const selectedField = () => fields.find((field) => field.id === selected()) ?? fields[0]!
  const visibleExams = () => examsUnderField(selected())
  const renderField = (fieldId: string, level: number): JSX.Element => {
    const field = fields.find((item) => item.id === fieldId)!
    const children = childrenOf(field.id)
    return (
      <li role="none">
        <button
          type="button"
          role="treeitem"
          class="field-item"
          aria-selected={selected() === field.id ? 'true' : 'false'}
          aria-pressed={selected() === field.id ? 'true' : 'false'}
          aria-level={level}
          onClick={() => setSelected(field.id)}
        >
          {field.label}
        </button>
        {children.length > 0 && (
          <ul role="group">
            <For each={children}>{(child) => renderField(child.id, level + 1)}</For>
          </ul>
        )}
      </li>
    )
  }

  return (
    <main class="screen field-screen">
      <button class="text-button" type="button" onClick={props.onBack}>
        <ChevronLeftIcon /> 学習対象
      </button>
      <h1>学習分野</h1>
      <p class="map-sample-note">AZ-900 の見本</p>
      <nav aria-label="学習分野" class="field-tree-wrap">
        <ul class="field-tree" role="tree" aria-label="学習分野">
          <For each={fields.filter((field) => !field.parent)}>{(field) => renderField(field.id, 1)}</For>
        </ul>
      </nav>
      <section class="field-exams" aria-live="polite" aria-labelledby="field-exams-title">
        <h2 id="field-exams-title">{selectedField().label}の資格</h2>
        <ul>
          <For each={visibleExams()}>{(exam) => <li>{exam.label}</li>}</For>
        </ul>
        {visibleExams().length === 0 && <p>この分野に該当する資格はありません。</p>}
      </section>
      <Button onClick={props.onAll}>全体から解く</Button>
      <p class="notice">問題は架空の内容で、資格や分野では絞り込まれません。</p>
    </main>
  )
}
