import { createEffect, createMemo, createSignal, For, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { loadCurriculum } from '#modules/concept/features/get-curriculum/client/store.ts'
import type { Curriculum } from '#modules/concept/features/get-curriculum/contract.ts'
import { buildCurriculumTree } from '#modules/concept/features/get-curriculum/client/view.ts'
import type { CurriculumTreeNode } from '#modules/concept/features/get-curriculum/client/view.ts'

export type CurriculumGraphProps = { examId: string; examName: string }

const TreeNode = (props: {
  node: CurriculumTreeNode
  selected: () => string | undefined
  select: (id: string) => void
  expanded: () => ReadonlySet<string>
  toggle: (id: string, button: HTMLButtonElement) => void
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
            aria-pressed={
              props.node.associations.length > 0 ? (props.selected() === props.node.id ? 'true' : 'false') : undefined
            }
            aria-expanded={expandable ? (isExpanded() ? 'true' : 'false') : undefined}
            onClick={(event) => {
              if (props.node.associations.length > 0) props.select(props.node.id)
              if (expandable) props.toggle(props.node.id, event.currentTarget)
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
  const toggle = (id: string, button: HTMLButtonElement) => {
    const willExpand = !expanded().has(id)
    setExpanded((current) => {
      const next = new Set(current)
      if (willExpand) next.add(id)
      else next.delete(id)
      return next
    })
    if (willExpand) {
      requestAnimationFrame(() => {
        const scroll = button.closest('.curriculum-scroll')
        const children = button.parentElement?.querySelector(':scope > .curriculum-tree-list')
        if (scroll instanceof HTMLElement && children instanceof HTMLElement) {
          scroll.scrollLeft += Math.max(
            0,
            children.getBoundingClientRect().right - scroll.getBoundingClientRect().right,
          )
        }
      })
    }
  }
  createEffect(
    () => props.examId,
    (examId) => {
      setData(undefined)
      setSelected(undefined)
      setExpanded(new Set<string>())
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
                {(association) => (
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
                      <div>
                        <dt>notes</dt>
                        <dd>{association.notes || 'なし'}</dd>
                      </div>
                    </dl>
                  </article>
                )}
              </For>
            </section>
          )}
        </Show>
      </Show>
    </section>
  )
}
