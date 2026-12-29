import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, For, Show } from 'solid-js'
import { CheckIcon } from '#platform/ui/icons.tsx'
import { loadCatalog, type Catalog } from '#modules/concept/catalog.ts'

export type FieldTreeProps = {
  hasLastPosition: boolean
  onAdd: (fieldId: string) => void
  onEdit: (examId: string, fieldId: string) => void
  onResume: () => void
  onSolve: () => void
}
type FieldBranchProps = {
  fieldId: string
  level: number
  fields: () => Catalog['fields']
  selected: () => string
  setSelected: (field: string) => void
}

const FieldBranch = (props: FieldBranchProps): JSX.Element => {
  const field = () => props.fields().find((item) => item.id === props.fieldId)!
  const children = () => props.fields().filter((item) => item.parent === props.fieldId)
  return (
    <li role="none">
      <button
        type="button"
        role="treeitem"
        class="field-item"
        aria-selected={props.selected() === props.fieldId ? 'true' : 'false'}
        aria-pressed={props.selected() === props.fieldId ? 'true' : 'false'}
        aria-level={props.level}
        onClick={() => props.setSelected(props.fieldId)}
      >
        {field().name}
      </button>
      <Show when={children().length > 0}>
        <ul role="group">
          <For each={children()} keyed={(child) => child.id}>
            {(child) => (
              <FieldBranch
                fieldId={child().id}
                level={props.level + 1}
                fields={props.fields}
                selected={props.selected}
                setSelected={props.setSelected}
              />
            )}
          </For>
        </ul>
      </Show>
    </li>
  )
}

export const FieldTree = (props: FieldTreeProps): JSX.Element => {
  const [selected, setSelected] = createSignal(sessionStorage.getItem('algernon-selected-field') ?? '基礎')
  const [expandedExam, setExpandedExam] = createSignal<string>()
  const [catalog, setCatalog] = createSignal<Catalog>()
  const [loading, setLoading] = createSignal(true)
  const [error, setError] = createSignal(false)
  let request = 0
  createEffect(
    () => selected(),
    (field) => {
      const current = ++request
      setLoading(true)
      setError(false)
      void loadCatalog(field)
        .then((data) => {
          if (current === request) setCatalog(data)
        })
        .catch(() => {
          if (current === request) setError(true)
        })
        .finally(() => {
          if (current === request) setLoading(false)
        })
      return () => {
        request += 1
      }
    },
  )
  const fields = () => catalog()?.fields ?? []
  const selectedField = () => fields().find((field) => field.id === selected())
  const selectField = (fieldId: string) => {
    sessionStorage.setItem('algernon-selected-field', fieldId)
    setSelected(fieldId)
    setExpandedExam(undefined)
  }
  createEffect(
    () => [loading(), catalog(), selected()],
    ([isLoading, currentCatalog]) => {
      if (!isLoading && currentCatalog) {
        ;[...document.querySelectorAll<HTMLElement>('.field-tree [role="group"]')].toReversed().forEach((group) => {
          const parent = group.parentElement
          const parentNode = parent?.querySelector<HTMLElement>(':scope > .field-item, :scope > .field-root-label')
          const children = [...group.children]
          if (!parentNode || children.length === 0) return
          const first = children[0]?.querySelector(':scope > .field-item')
          const last = children.at(-1)?.querySelector(':scope > .field-item')
          if (!first || !last) return
          const center = (first.getBoundingClientRect().left + last.getBoundingClientRect().right) / 2
          const groupRect = group.getBoundingClientRect()
          const shift = center - (groupRect.left + groupRect.width / 2)
          group.style.setProperty('--field-stem-shift', `${shift}px`)
          parentNode.style.transform = `translateX(${shift}px)`
        })
        document
          .querySelector('.field-item[aria-pressed="true"]')
          ?.scrollIntoView({ block: 'nearest', inline: 'center' })
      }
    },
  )
  return (
    <main class="screen field-screen">
      <Show when={props.hasLastPosition}>
        <button class="resume" type="button" onClick={props.onResume}>
          前回の続きから
        </button>
      </Show>
      <h1>学習分野</h1>
      <p class="map-sample-note">AZ-900 の見本</p>
      <Show when={loading()}>
        <p role="status">分野を読み込んでいます。</p>
      </Show>
      <Show when={error()}>
        <p role="alert">分野を読み込めませんでした。再読み込みしてください。</p>
      </Show>
      <Show when={catalog()}>
        <nav aria-label="学習分野" class="field-tree-wrap">
          <ul class="field-tree" role="tree" aria-label="学習分野">
            <li class="field-tree-root" role="none">
              <span class="field-root-label">分野</span>
              <ul role="group">
                <For each={fields().filter((field) => !field.parent)} keyed={(field) => field.id}>
                  {(field) => (
                    <FieldBranch
                      fieldId={field().id}
                      level={1}
                      fields={fields}
                      selected={selected}
                      setSelected={selectField}
                    />
                  )}
                </For>
              </ul>
            </li>
          </ul>
        </nav>
        <section class="field-exams" aria-live="polite" aria-labelledby="field-exams-title">
          <h2 id="field-exams-title">{selectedField()?.name ?? '分野'}の資格</h2>
          <ul>
            <For each={catalog()?.exams ?? []}>
              {(exam) => (
                <li class="field-exam">
                  <button
                    class="field-exam-toggle"
                    type="button"
                    aria-expanded={expandedExam() === exam.id ? 'true' : 'false'}
                    onClick={() => setExpandedExam(expandedExam() === exam.id ? undefined : exam.id)}
                  >
                    <span>{exam.code ?? exam.name}</span>
                    <Show when={exam.acquired}>
                      <span class="acquired-mark">
                        <CheckIcon />
                        取得済み
                      </span>
                    </Show>
                  </button>
                  <Show when={expandedExam() === exam.id}>
                    <div class="field-exam-actions">
                      <Show when={exam.isSample} fallback={<span class="exam-state">準備中</span>}>
                        <button type="button" onClick={props.onSolve}>
                          問題を解く
                        </button>
                      </Show>
                      <button type="button" onClick={() => props.onEdit(exam.id, selected())}>
                        編集する
                      </button>
                      <Show when={exam.isSample}>
                        <p class="notice">問題は架空の内容で、資格や分野では絞り込まれません。</p>
                      </Show>
                    </div>
                  </Show>
                </li>
              )}
            </For>
          </ul>
          <Show when={catalog()?.exams.length === 0}>
            <p>この分野に該当する資格はありません。</p>
          </Show>
          <button class="primary-button exam-add" type="button" onClick={() => props.onAdd(selected())}>
            資格を追加
          </button>
        </section>
      </Show>
    </main>
  )
}
