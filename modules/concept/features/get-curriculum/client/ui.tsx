import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { loadCurriculum } from '#modules/concept/features/get-curriculum/client/store.ts'
import type { Curriculum } from '#modules/concept/features/get-curriculum/contract.ts'
import {
  associationNeighbors,
  liftAssociations,
  longestPathRanks,
  transitiveReduction,
} from '#modules/concept/features/get-curriculum/client/view.ts'

export type CurriculumGraphProps = { examId: string }
export const CurriculumGraph = (props: CurriculumGraphProps): JSX.Element => {
  const [data, setData] = createSignal<Curriculum>()
  const [error, setError] = createSignal(false)
  const [selected, setSelected] = createSignal<string>()
  const [mapElement, setMapElement] = createSignal<HTMLDivElement>()
  createEffect(
    () => selected(),
    (identifier) => {
      if (!identifier) return
      requestAnimationFrame(() =>
        mapElement()
          ?.querySelector('[data-current-focus="true"]')
          ?.scrollIntoView({ block: 'nearest', inline: 'center' }),
      )
    },
  )
  createEffect(
    () => props.examId,
    (examId) =>
      void loadCurriculum(examId)
        .then(setData)
        .catch(() => setError(true)),
  )

  const view = createMemo(() => {
    const curriculum = data()
    if (!curriculum) return undefined
    const itemById = new Map(curriculum.items.map((item) => [item.identifier, item]))
    const hierarchy = curriculum.associations.filter((edge) => edge.associationType === 'isChildOf')
    const parentById = new Map(hierarchy.map((edge) => [edge.originId, edge.destinationId]))
    const childrenOf = (identifier: string) =>
      hierarchy
        .filter((edge) => edge.destinationId === identifier)
        .map((edge) => itemById.get(edge.originId))
        .filter((item) => item !== undefined)
        .toSorted((left, right) => left.sortOrder - right.sortOrder)
    const fields = curriculum.items
      .filter((item) => item.itemType === '分野')
      .toSorted((left, right) => left.sortOrder - right.sortOrder)
    const focus = itemById.get(selected() ?? '')
    const ancestors: NonNullable<typeof focus>[] = []
    let parentId = focus ? parentById.get(focus.identifier) : undefined
    while (parentId) {
      const parent = itemById.get(parentId)
      if (!parent || ancestors.some((item) => item.identifier === parent.identifier)) break
      ancestors.push(parent)
      parentId = parentById.get(parent.identifier)
    }
    const visible = new Set(fields.map((item) => item.identifier))
    if (focus) visible.add(focus.identifier)
    for (const ancestor of ancestors) visible.add(ancestor.identifier)
    const lifted = liftAssociations(curriculum.associations, visible)
    const reduced = transitiveReduction(lifted)
    const graph = longestPathRanks(fields, reduced)
    const subtree = new Set<string>()
    if (focus) {
      const addDescendants = (identifier: string) => {
        if (subtree.has(identifier)) return
        subtree.add(identifier)
        for (const child of childrenOf(identifier)) addDescendants(child.identifier)
      }
      addDescendants(focus.identifier)
    }
    const neighbors = associationNeighbors(curriculum.associations, subtree)
    const rows = focus
      ? curriculum.associations
          .filter(
            (edge) =>
              edge.associationType !== 'isChildOf' && (subtree.has(edge.originId) || subtree.has(edge.destinationId)),
          )
          .map((edge) => ({
            ...edge,
            origin: itemById.get(edge.originId)?.fullStatement ?? '',
            destination: itemById.get(edge.destinationId)?.fullStatement ?? '',
          }))
      : []
    const related = rows.filter((edge) => edge.associationType === 'isRelatedTo')
    const partOf = rows.filter((edge) => edge.associationType === 'isPartOf')
    const precedesIn = neighbors.predecessors.map((id) => itemById.get(id)).filter((value) => value !== undefined)
    const precedesOut = neighbors.successors.map((id) => itemById.get(id)).filter((value) => value !== undefined)
    return {
      fields,
      graph,
      focus,
      ancestors,
      children: focus ? childrenOf(focus.identifier) : [],
      precedesIn,
      precedesOut,
      related,
      partOf,
      notes: rows.filter((edge) => edge.notes.trim().length > 0),
      reduced,
    }
  })

  const [fieldList, setFieldList] = createSignal<HTMLDivElement>()
  const [overviewPaths, setOverviewPaths] = createSignal<{ id: string; d: string }[]>([])
  createEffect(
    () => {
      const current = view()
      const graph = current?.graph ?? []
      const edges = current?.reduced.filter((edge) => edge.associationType === 'precedes') ?? []
      const list = fieldList()
      if (!list) return
      let frame = 0
      const measure = () => {
        cancelAnimationFrame(frame)
        frame = requestAnimationFrame(() => {
          const bounds = list.getBoundingClientRect()
          const paths = edges.flatMap((edge) => {
            const from = list.querySelector(`[data-node-id="${CSS.escape(edge.from)}"]`)
            const to = list.querySelector(`[data-node-id="${CSS.escape(edge.to)}"]`)
            if (!from || !to) return []
            const source = from.getBoundingClientRect()
            const target = to.getBoundingClientRect()
            const x1 = source.right - bounds.left
            const y1 = source.top + source.height / 2 - bounds.top
            const x2 = target.left - bounds.left
            const y2 = target.top + target.height / 2 - bounds.top
            const bend = (x1 + x2) / 2
            return [{ id: edge.identifier, d: `M ${x1} ${y1} L ${bend} ${y1} L ${bend} ${y2} L ${x2} ${y2}` }]
          })
          setOverviewPaths(paths)
        })
      }
      const observer = new ResizeObserver(measure)
      observer.observe(list)
      for (const node of graph) {
        const element = list.querySelector(`[data-node-id="${CSS.escape(node.item.identifier)}"]`)
        if (element) observer.observe(element)
      }
      measure()
      onCleanup(() => {
        cancelAnimationFrame(frame)
        observer.disconnect()
      })
    },
    () => undefined,
  )

  const focus = () => view()?.focus
  const legend = createMemo(() => {
    const current = view()
    if (!current) return [] as string[]
    const names = new Set<string>()
    if (!current.focus && current.graph.some((node) => node.rank < 2)) names.add('precedes')
    if (current.precedesIn.length + current.precedesOut.length > 0) names.add('precedes')
    if (current.related.length > 0) names.add('isRelatedTo')
    if (current.partOf.length > 0) names.add('isPartOf')
    return [...names]
  })

  return (
    <section class="curriculum" aria-label="カリキュラム">
      <h2>カリキュラム</h2>
      <Show when={error()}>
        <p role="alert">カリキュラムを読み込めませんでした。</p>
      </Show>
      <Show
        when={data()?.document}
        fallback={
          <div class="curriculum-skeleton" role="img" aria-label="カリキュラム未登録">
            <span />
            <span />
            <span />
            <span />
            <span />
            <i />
            <i />
          </div>
        }
      >
        <div class="curriculum-map" role="region" aria-label="カリキュラム" ref={setMapElement}>
          <Show
            when={focus()}
            fallback={
              <div class="curriculum-field-list" aria-label="分野一覧" ref={setFieldList}>
                <svg
                  class="curriculum-overview-edges"
                  aria-label="precedes 関係"
                  viewBox={`0 0 ${fieldList()?.clientWidth ?? 1} ${fieldList()?.clientHeight ?? 1}`}
                  data-edge-count={overviewPaths().length}
                >
                  <defs>
                    <marker
                      id="curriculum-overview-arrow"
                      markerWidth="8"
                      markerHeight="8"
                      refX="7"
                      refY="3"
                      orient="auto"
                    >
                      <path d="M0,0 L0,6 L8,3 z" />
                    </marker>
                  </defs>
                  <For each={overviewPaths()}>
                    {(edge) => (
                      <path
                        class="curriculum-overview-edge"
                        data-edge-id={edge.id}
                        d={edge.d}
                        marker-end="url(#curriculum-overview-arrow)"
                      />
                    )}
                  </For>
                </svg>
                <For each={[0, 1, 2]}>
                  {(rank) => (
                    <div class="curriculum-field-column">
                      <For each={view()?.graph.filter((node) => node.rank === rank) ?? []}>
                        {(node) => (
                          <button
                            class="curriculum-focus-box"
                            type="button"
                            data-node-id={node.item.identifier}
                            onClick={() => setSelected(node.item.identifier)}
                          >
                            {node.item.fullStatement}
                          </button>
                        )}
                      </For>
                    </div>
                  )}
                </For>
              </div>
            }
          >
            {(item) => (
              <div class="curriculum-focus-view">
                <nav class="curriculum-trail" aria-label="上の階層">
                  <button type="button" onClick={() => setSelected(undefined)}>
                    分野一覧に戻る
                  </button>
                  <For each={[...(view()?.ancestors ?? [])].toReversed()}>
                    {(ancestor) => (
                      <button type="button" onClick={() => setSelected(ancestor.identifier)}>
                        {ancestor.fullStatement}
                      </button>
                    )}
                  </For>
                  <button type="button" aria-current="page">
                    {item().fullStatement}
                  </button>
                </nav>
                <Show when={(view()?.precedesIn.length ?? 0) > 0}>
                  <section
                    class="curriculum-relation-block curriculum-precedes-in"
                    aria-label="中心へ precedes する項目"
                  >
                    <h3>中心へ precedes する項目</h3>
                    <For each={view()?.precedesIn ?? []}>
                      {(edge) => (
                        <button class="curriculum-focus-box" type="button" onClick={() => setSelected(edge.identifier)}>
                          {edge.fullStatement}
                        </button>
                      )}
                    </For>
                    <div class="curriculum-arrow precedes-arrow" aria-hidden="true">
                      <span />
                    </div>
                  </section>
                </Show>
                <article class="curriculum-center" aria-label="中心項目" data-current-focus="true">
                  <span>中心</span>
                  <h3>{item().fullStatement}</h3>
                </article>
                <Show when={(view()?.children.length ?? 0) > 0}>
                  <section class="curriculum-relation-block curriculum-contents" aria-label="中身">
                    <h3>中身</h3>
                    <For each={view()?.children ?? []}>
                      {(child) => (
                        <button
                          class="curriculum-focus-box"
                          type="button"
                          onClick={() => setSelected(child.identifier)}
                        >
                          {child.fullStatement}
                        </button>
                      )}
                    </For>
                  </section>
                </Show>
                <Show when={(view()?.precedesOut.length ?? 0) > 0}>
                  <section
                    class="curriculum-relation-block curriculum-precedes-out"
                    aria-label="中心が precedes する項目"
                  >
                    <div class="curriculum-arrow precedes-arrow" aria-hidden="true">
                      <span />
                    </div>
                    <h3>中心が precedes する項目</h3>
                    <For each={view()?.precedesOut ?? []}>
                      {(edge) => (
                        <button class="curriculum-focus-box" type="button" onClick={() => setSelected(edge.identifier)}>
                          {edge.fullStatement}
                        </button>
                      )}
                    </For>
                  </section>
                </Show>
                <Show when={(view()?.related.length ?? 0) > 0}>
                  <section class="curriculum-relation-block curriculum-related" aria-label="関連">
                    <h3>関連</h3>
                    <For each={view()?.related ?? []}>
                      {(edge) => (
                        <button
                          class="curriculum-focus-box"
                          type="button"
                          onClick={() =>
                            setSelected(edge.originId === item().identifier ? edge.destinationId : edge.originId)
                          }
                        >
                          {edge.originId === item().identifier ? edge.destination : edge.origin}
                        </button>
                      )}
                    </For>
                  </section>
                </Show>
                <Show when={(view()?.partOf.length ?? 0) > 0}>
                  <section class="curriculum-relation-block curriculum-partof" aria-label="部分">
                    <h3>部分</h3>
                    <For each={view()?.partOf ?? []}>
                      {(edge) => (
                        <button
                          class="curriculum-focus-box"
                          type="button"
                          onClick={() =>
                            setSelected(edge.originId === item().identifier ? edge.destinationId : edge.originId)
                          }
                        >
                          {edge.originId === item().identifier ? edge.destination : edge.origin}
                        </button>
                      )}
                    </For>
                  </section>
                </Show>
                <Show when={(view()?.notes.length ?? 0) > 0}>
                  <section class="curriculum-notes" aria-label="関連の理由">
                    <For each={view()?.notes ?? []}>
                      {(edge) => (
                        <p>
                          {edge.origin} / {edge.associationType} / {edge.destination}
                          <span>{edge.notes}</span>
                        </p>
                      )}
                    </For>
                  </section>
                </Show>
              </div>
            )}
          </Show>
          <Show when={legend().length > 0}>
            <ul class="curriculum-legend" aria-label="関連の凡例">
              <For each={legend()}>
                {(name) => (
                  <li>
                    <svg viewBox="0 0 48 14" aria-hidden="true">
                      <Show when={name === 'precedes'}>
                        <path
                          class="curriculum-legend-precedes"
                          d="M2 7h40"
                          marker-end="url(#curriculum-legend-arrow)"
                        />
                      </Show>
                      <Show when={name === 'isRelatedTo'}>
                        <path class="curriculum-legend-related" d="M2 7h44" />
                      </Show>
                      <Show when={name === 'isPartOf'}>
                        <path class="curriculum-legend-part" d="M2 4h44m-44 6h44" />
                      </Show>
                      <defs>
                        <marker
                          id="curriculum-legend-arrow"
                          markerWidth="8"
                          markerHeight="8"
                          refX="7"
                          refY="3"
                          orient="auto"
                        >
                          <path d="M0,0 L0,6 L8,3 z" />
                        </marker>
                      </defs>
                    </svg>
                    <span>{name}</span>
                  </li>
                )}
              </For>
            </ul>
          </Show>
        </div>
      </Show>
    </section>
  )
}
