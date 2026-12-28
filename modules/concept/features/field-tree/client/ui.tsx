import type { JSX } from '@solidjs/web'
import { createEffect, createSignal, For, onCleanup, Show } from 'solid-js'
import { Button } from '#platform/ui/button.tsx'
import { CheckIcon, ChevronLeftIcon } from '#platform/ui/icons.tsx'
import { loadCatalog, type Catalog } from '#modules/concept/catalog.ts'

export type FieldTreeProps = { onAll: () => void; onBack: () => void }

export const FieldTree = (props: FieldTreeProps): JSX.Element => {
  const [selected, setSelected] = createSignal('基礎')
  const [root, setRoot] = createSignal('情報技術')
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
      onCleanup(() => {
        request += 1
      })
    },
  )
  const fields = () => catalog()?.fields ?? []
  const childrenOf = (parent: string) => fields().filter((field) => field.parent === parent)
  const selectedField = () => fields().find((field) => field.id === selected())
  const renderField = (fieldId: string, level: number): JSX.Element => {
    const field = fields().find((item) => item.id === fieldId)!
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
          {field.name}
        </button>
        <Show when={children.length > 0}>
          <ul role="group">
            <For each={children}>{(child) => renderField(child.id, level + 1)}</For>
          </ul>
        </Show>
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
      <Show when={loading()}>
        <p role="status">分野を読み込んでいます。</p>
      </Show>
      <Show when={error()}>
        <p role="alert">分野を読み込めませんでした。再読み込みしてください。</p>
      </Show>
      <Show when={catalog()}>
        <nav class="root-field-selector" aria-label="分野の大分類">
          <For each={fields().filter((field) => !field.parent)}>
            {(field) => (
              <button
                type="button"
                aria-pressed={root() === field.id ? 'true' : 'false'}
                onClick={() => {
                  setRoot(field.id)
                  setSelected(field.id)
                }}
              >
                {field.name}
              </button>
            )}
          </For>
        </nav>
        <nav aria-label="学習分野" class="field-tree-wrap">
          <ul class="field-tree" role="tree" aria-label="学習分野">
            <For each={fields().filter((field) => !field.parent && field.id === root())}>
              {(field) => renderField(field.id, 1)}
            </For>
          </ul>
        </nav>
        <section class="field-exams" aria-live="polite" aria-labelledby="field-exams-title">
          <h2 id="field-exams-title">{selectedField()?.name ?? '分野'}の資格</h2>
          <ul>
            <For each={catalog()?.exams ?? []}>
              {(exam) => (
                <li>
                  {exam.code ?? exam.name}
                  <Show when={exam.acquired}>
                    {' '}
                    <span class="acquired-mark">
                      <CheckIcon />
                      取得済み
                    </span>
                  </Show>
                </li>
              )}
            </For>
          </ul>
          <Show when={catalog()?.exams.length === 0}>
            <p>この分野に該当する資格はありません。</p>
          </Show>
        </section>
      </Show>
      <Button onClick={props.onAll}>全体から解く</Button>
      <p class="notice">問題は架空の内容で、資格や分野では絞り込まれません。</p>
    </main>
  )
}
