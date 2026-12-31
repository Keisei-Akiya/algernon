import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { loadCurriculum, saveInterpretation } from '#modules/concept/features/get-curriculum/client/store.ts'
import type { Curriculum } from '#modules/concept/features/get-curriculum/contract.ts'
import { buildCurriculumTree } from '#modules/concept/features/get-curriculum/client/view.ts'
import type { CurriculumTreeNode } from '#modules/concept/features/get-curriculum/client/view.ts'

export type CurriculumGraphProps = { examId: string; examName: string }

const TreeNode = (props: {
  node: CurriculumTreeNode
  selected: () => string | undefined
  select: (id: string) => void
  expanded: () => ReadonlySet<string>
  toggle: (id: string) => void
}): JSX.Element => {
  const expandable = props.node.children.length > 0
  const isExpanded = () => props.expanded().has(props.node.id)
  return (
    <li class="curriculum-tree-node">
      <div class="curriculum-branch">
        <Show
          when={expandable || props.node.associations.length > 0}
          fallback={<span class="curriculum-box">{props.node.label}</span>}
        >
          <button
            class={`curriculum-box${props.node.associations.length > 0 ? ' curriculum-associated' : ''}`}
            type="button"
            data-curriculum-id={props.node.id}
            aria-pressed={
              props.node.associations.length > 0 ? (props.selected() === props.node.id ? 'true' : 'false') : undefined
            }
            aria-expanded={expandable ? (isExpanded() ? 'true' : 'false') : undefined}
            onClick={() => {
              if (props.node.associations.length > 0) props.select(props.node.id)
              if (expandable) props.toggle(props.node.id)
            }}
          >
            <span>{props.node.label}</span>
            <Show when={expandable}>
              <span class="curriculum-expansion-marker" aria-hidden="true">
                {isExpanded() ? '−' : '+'}
              </span>
            </Show>
          </button>
        </Show>
        <Show when={expandable && isExpanded()}>
          <ul class="curriculum-tree-list">
            <For each={props.node.children}>
              {(child) => (
                <TreeNode
                  node={child}
                  selected={props.selected}
                  select={props.select}
                  expanded={props.expanded}
                  toggle={props.toggle}
                />
              )}
            </For>
          </ul>
        </Show>
      </div>
    </li>
  )
}

export const CurriculumGraph = (props: CurriculumGraphProps): JSX.Element => {
  const [data, setData] = createSignal<Curriculum>()
  const [error, setError] = createSignal(false)
  const [selected, setSelected] = createSignal<string>()
  const [expanded, setExpanded] = createSignal<ReadonlySet<string>>(new Set())
  const [interpretations, setInterpretations] = createSignal<Readonly<Record<string, string>>>({})
  const [saveStates, setSaveStates] = createSignal<Readonly<Record<string, 'saved' | 'error' | 'saving' | undefined>>>(
    {},
  )
  const toggle = (id: string) => {
    setExpanded((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  createEffect(
    () => props.examId,
    (examId) => {
      setData(undefined)
      setSelected(undefined)
      setExpanded(new Set<string>())
      setInterpretations({})
      setSaveStates({})
      setError(false)
      void loadCurriculum(examId)
        .then(setData)
        .catch(() => setError(true))
    },
  )
  const tree = createMemo(() => {
    const curriculum = data()
    return curriculum ? buildCurriculumTree(props.examName, curriculum.items, curriculum.associations) : undefined
  })
  createEffect(
    () => [tree(), expanded()] as const,
    ([currentTree, currentExpanded]) => {
      if (!currentTree) return
      requestAnimationFrame(() => {
        const scroll = document.querySelector<HTMLElement>('.curriculum-scroll[aria-label]')
        if (!scroll) return
        const lists = [
          ...scroll.querySelectorAll<HTMLElement>('.curriculum-branch > .curriculum-tree-list'),
        ].toReversed()
        for (const list of lists) {
          const branch = list.parentElement
          const box = branch?.querySelector<HTMLElement>(':scope > .curriculum-box')
          const first = list.firstElementChild?.querySelector<HTMLElement>(
            ':scope > .curriculum-branch > .curriculum-box',
          )
          const last = list.lastElementChild?.querySelector<HTMLElement>(
            ':scope > .curriculum-branch > .curriculum-box',
          )
          if (!box || !first || !last) continue
          const center = (first.getBoundingClientRect().left + last.getBoundingClientRect().right) / 2
          const rect = list.getBoundingClientRect()
          const shift = center - (rect.left + rect.width / 2)
          list.style.setProperty('--curriculum-stem-shift', `${shift}px`)
          box.style.transform = `translateX(${shift}px)`
        }
        if (currentExpanded.size === 0) {
          scroll.querySelector('.curriculum-root-box')?.scrollIntoView({ block: 'nearest', inline: 'center' })
          return
        }
        const activeId = [...currentExpanded].at(-1)
        const activeBox = [...scroll.querySelectorAll<HTMLButtonElement>('[data-curriculum-id]')].find(
          (button) => button.dataset['curriculumId'] === activeId,
        )
        const children = activeBox?.parentElement?.querySelector<HTMLElement>(':scope > .curriculum-tree-list')
        if (!activeBox || !children) return
        const boxRect = activeBox.getBoundingClientRect()
        const childRect = children.getBoundingClientRect()
        const scrollRect = scroll.getBoundingClientRect()
        const left = Math.min(boxRect.left, childRect.left)
        const right = Math.max(boxRect.right, childRect.right)
        if (left < scrollRect.left) scroll.scrollLeft += left - scrollRect.left
        if (right > scrollRect.right) scroll.scrollLeft += right - scrollRect.right
      })
    },
  )
  const chosen = createMemo(() =>
    tree()
      ?.children.flatMap((field) => [field, ...field.children, ...field.children.flatMap((item) => item.children)])
      .find((item) => item.id === selected()),
  )
  return (
    <section class="curriculum" aria-label="カリキュラム">
      <h2>カリキュラム</h2>
      <Show when={error()}>
        <p role="alert">カリキュラムを読み込めませんでした。</p>
      </Show>
      <Show
        when={data()?.document}
        fallback={
          <div class="curriculum-map" role="img" aria-label="カリキュラム未登録">
            <div class="curriculum-scroll">
              <ul class="curriculum-tree-list curriculum-tree-root">
                <li class="curriculum-tree-node">
                  <div class="curriculum-branch">
                    <span class="curriculum-box curriculum-root-box">試験</span>
                    <ul class="curriculum-tree-list">
                      <li class="curriculum-tree-node">
                        <div class="curriculum-branch">
                          <span class="curriculum-box">分野</span>
                          <ul class="curriculum-tree-list">
                            <li class="curriculum-tree-node">
                              <div class="curriculum-branch">
                                <span class="curriculum-box">項目</span>
                                <ul class="curriculum-tree-list">
                                  <li class="curriculum-tree-node">
                                    <div class="curriculum-branch">
                                      <span class="curriculum-box">小項目</span>
                                    </div>
                                  </li>
                                </ul>
                              </div>
                            </li>
                          </ul>
                        </div>
                      </li>
                    </ul>
                  </div>
                </li>
              </ul>
            </div>
          </div>
        }
      >
        <div class="curriculum-map">
          <div class="curriculum-scroll" aria-label="カリキュラムの階層">
            <ul class="curriculum-tree-list curriculum-tree-root">
              <li class="curriculum-tree-node">
                <div class="curriculum-branch">
                  <span class="curriculum-box curriculum-root-box">{props.examName}</span>
                  <Show when={tree()}>
                    {(root) => (
                      <ul class="curriculum-tree-list">
                        <For each={root().children}>
                          {(child) => (
                            <TreeNode
                              node={child}
                              selected={selected}
                              select={setSelected}
                              expanded={expanded}
                              toggle={toggle}
                            />
                          )}
                        </For>
                      </ul>
                    )}
                  </Show>
                </div>
              </li>
            </ul>
          </div>
        </div>
        <Show when={chosen()}>
          {(item) => (
            <section class="curriculum-notes" aria-label="選択項目の関連メモ">
              <h3>{item().label}</h3>
              <For each={item().associations}>
                {(association) => {
                  const text = () => interpretations()[association.identifier] ?? association.interpretation
                  const state = () => saveStates()[association.identifier]
                  const save = async () => {
                    setSaveStates((current) => ({ ...current, [association.identifier]: 'saving' }))
                    try {
                      const interpretation = await saveInterpretation(
                        props.examId,
                        association.identifier,
                        text().trim(),
                      )
                      setInterpretations((current) => ({ ...current, [association.identifier]: interpretation }))
                      setSaveStates((current) => ({ ...current, [association.identifier]: 'saved' }))
                    } catch {
                      setSaveStates((current) => ({ ...current, [association.identifier]: 'error' }))
                    }
                  }
                  return (
                    <article>
                      <dl>
                        <div>
                          <dt>origin</dt>
                          <dd>
                            {
                              data()?.items.find((candidate) => candidate.identifier === association.originId)
                                ?.fullStatement
                            }
                          </dd>
                        </div>
                        <div>
                          <dt>type</dt>
                          <dd>{association.associationType}</dd>
                        </div>
                        <div>
                          <dt>destination</dt>
                          <dd>
                            {
                              data()?.items.find((candidate) => candidate.identifier === association.destinationId)
                                ?.fullStatement
                            }
                          </dd>
                        </div>
                        <Show when={association.notes}>
                          <div>
                            <dt>シラバスの語</dt>
                            <dd>{association.notes}</dd>
                          </div>
                        </Show>
                      </dl>
                      <label class="curriculum-interpretation-label" for={`interpretation-${association.identifier}`}>
                        解釈
                      </label>
                      <textarea
                        id={`interpretation-${association.identifier}`}
                        aria-label="解釈"
                        maxlength={500}
                        value={text()}
                        onInput={(event) => {
                          setInterpretations((current) => ({
                            ...current,
                            [association.identifier]: event.currentTarget.value,
                          }))
                          setSaveStates((current) => ({ ...current, [association.identifier]: undefined }))
                        }}
                      />
                      <button
                        class="curriculum-save"
                        type="button"
                        onClick={() => void save()}
                        disabled={state() === 'saving'}
                      >
                        保存
                      </button>
                      <Show when={state() === 'saved'}>
                        <p class="curriculum-save-state" role="status">
                          保存しました
                        </p>
                      </Show>
                      <Show when={state() === 'error'}>
                        <p class="curriculum-save-error" role="alert">
                          保存できませんでした。再度お試しください。
                        </p>
                      </Show>
                    </article>
                  )
                }}
              </For>
            </section>
          )}
        </Show>
      </Show>
    </section>
  )
}
