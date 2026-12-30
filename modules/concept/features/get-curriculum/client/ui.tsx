import { createEffect, createMemo, createSignal, For, onCleanup, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import cytoscape from 'cytoscape'
import dagre from 'cytoscape-dagre'
import { loadCurriculum } from '#modules/concept/features/get-curriculum/client/store.ts'
import type { Curriculum } from '#modules/concept/features/get-curriculum/contract.ts'
import { buildVisibleElements } from '#modules/concept/features/get-curriculum/client/view.ts'

cytoscape.use(dagre)

const theme = (): cytoscape.StylesheetJson => {
  const style = getComputedStyle(document.documentElement)
  const foreground = style.getPropertyValue('--fg').trim()
  const surface = style.getPropertyValue('--surface').trim()
  const border = style.getPropertyValue('--border-soft').trim()
  const muted = style.getPropertyValue('--muted').trim()
  const accent = style.getPropertyValue('--accent').trim()
  const orange = style.getPropertyValue('--solar-orange').trim()
  return [
    {
      selector: 'node',
      style: {
        label: 'data(label)',
        width: '112px',
        height: '56px',
        shape: 'round-rectangle',
        'background-color': surface,
        color: foreground,
        'border-color': border,
        'border-width': '2px',
        'font-size': '13px',
        'text-wrap': 'wrap',
        'text-max-width': '96px',
        'text-valign': 'center',
        'text-halign': 'center',
      },
    },
    { selector: 'node:selected', style: { 'border-color': accent, 'border-width': 4 } },
    {
      selector: 'edge',
      style: {
        width: 1.5,
        'line-color': muted,
        'target-arrow-color': muted,
        'target-arrow-shape': 'none',
        'curve-style': 'bezier',
      },
    },
    { selector: 'edge[associationType = "precedes"]', style: { width: 2, 'target-arrow-shape': 'triangle' } },
    { selector: 'edge[associationType = "isRelatedTo"]', style: { 'line-style': 'dashed' } },
    { selector: 'edge[associationType = "isPartOf"]', style: { width: 3, 'line-color': orange } },
    { selector: 'edge.active', style: { width: 4, 'line-color': accent, 'target-arrow-color': accent } },
  ]
}

export type CurriculumGraphProps = { examId: string; examName: string }
export const CurriculumGraph = (props: CurriculumGraphProps): JSX.Element => {
  const [data, setData] = createSignal<Curriculum>()
  const [error, setError] = createSignal(false)
  const [selected, setSelected] = createSignal<string>()
  const [expanded, setExpanded] = createSignal(new Set<string>())
  let canvas: HTMLDivElement | undefined
  let graph: cytoscape.Core | undefined
  let focusedId: string | undefined
  const elements = createMemo(() => {
    const curriculum = data()
    return curriculum
      ? buildVisibleElements(props.examName, curriculum.items, curriculum.associations, expanded())
      : { nodes: [], edges: [] }
  })
  createEffect(
    () => props.examId,
    (examId) => {
      void loadCurriculum(examId)
        .then(setData)
        .catch(() => setError(true))
    },
  )
  createEffect(
    () => elements(),
    (current) => {
      if (!canvas || current.nodes.length === 0) return undefined
      const layout: cytoscape.BaseLayoutOptions & {
        name: 'dagre'
        rankDir: 'LR'
        rankSep: number
        nodeSep: number
        fit: false
      } = { name: 'dagre', rankDir: 'LR', rankSep: 44, nodeSep: 16, fit: false }
      if (!graph) {
        graph = cytoscape({
          container: canvas,
          elements: [...current.nodes, ...current.edges],
          minZoom: 0.55,
          maxZoom: 2.5,
          userPanningEnabled: true,
          userZoomingEnabled: true,
          boxSelectionEnabled: false,
          autoungrabify: true,
          autounselectify: true,
          style: theme(),
        })
        graph
          .nodes()
          .union(graph.edges('[associationType = "isChildOf"], [associationType = "precedes"]'))
          .layout(layout)
          .run()
        graph.center(graph.nodes())
      } else {
        graph.elements().remove()
        graph.add([...current.nodes, ...current.edges])
        graph.style(theme())
        graph
          .nodes()
          .union(graph.edges('[associationType = "isChildOf"], [associationType = "precedes"]'))
          .layout(layout)
          .run()
        const focused = focusedId
        if (focused) {
          graph.center(graph.getElementById(focused))
          graph.panBy({ x: -56, y: 0 })
        }
      }
      const cy = graph
      const updateVisibleNodes = () => {
        const bounds = cy.container()?.getBoundingClientRect()
        if (!bounds) return
        const visible = cy.nodes().filter((node) => {
          const box = node.renderedBoundingBox()
          return box.x1 >= 0 && box.y1 >= 0 && box.x2 <= bounds.width && box.y2 <= bounds.height
        })
        canvas?.setAttribute(
          'data-field-x-order',
          JSON.stringify(
            cy
              .nodes('[itemType = "分野"]')
              .map((node) => ({ x: node.position('x'), label: node.data('label') }))
              .toSorted((a, b) => a.x - b.x)
              .map(({ label }) => label),
          ),
        )
        canvas?.setAttribute('data-rendered-node-count', String(visible.length))
        canvas?.setAttribute(
          'data-rendered-child-count',
          String(
            visible.filter((node) => node.data('itemType') === '項目' || node.data('itemType') === '小項目').length,
          ),
        )
      }
      const updatePan = () => canvas?.setAttribute('data-pan-x', String(cy.pan().x))
      cy.off('pan')
      cy.on('pan', updatePan)
      cy.on('pan zoom', updateVisibleNodes)
      updatePan()
      updateVisibleNodes()
      cy.off('tap', 'node')
      cy.on('tap', 'node', (event) => {
        const id = event.target.id()
        if (id !== 'curriculum-root') {
          focusedId = id
          setSelected(id)
          setExpanded((old) => new Set(old.has(id) ? [...old].filter((value) => value !== id) : [...old, id]))
        }
      })
      const observer = new MutationObserver(() => cy.style(theme()))
      observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
      return () => observer.disconnect()
    },
  )
  onCleanup(() => graph?.destroy())
  const selectedEdges = createMemo(() =>
    elements().edges.filter((edge) => edge.data.source === selected() || edge.data.target === selected()),
  )
  const chosen = createMemo(() => data()?.items.find((item) => item.identifier === selected()))
  const selectItem = (id: string) => {
    focusedId = id
    setSelected(id)
    setExpanded((old) => new Set(old.has(id) ? [...old].filter((value) => value !== id) : [...old, id]))
  }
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
        <div class="curriculum-map">
          <div
            class="curriculum-canvas"
            aria-label="カリキュラムの関係図"
            data-visible-node-count={elements().nodes.length}
            data-visible-edge-count={elements().edges.length}
            ref={(element) => {
              canvas = element
            }}
          />
          <details class="curriculum-list">
            <summary>項目一覧から選ぶ</summary>
            <div>
              <For each={data()?.items ?? []}>
                {(item) => (
                  <button
                    type="button"
                    aria-pressed={selected() === item.identifier ? 'true' : 'false'}
                    onClick={() => selectItem(item.identifier)}
                  >
                    {item.itemType}：{item.fullStatement}
                  </button>
                )}
              </For>
            </div>
          </details>
        </div>
        <ul class="curriculum-legend" aria-label="関連の凡例">
          <li>
            <span class="legend-child" />
            isChildOf
          </li>
          <li>
            <span class="legend-precedes" />
            precedes
          </li>
          <li>
            <span class="legend-related" />
            isRelatedTo
          </li>
          <li>
            <span class="legend-part" />
            isPartOf
          </li>
        </ul>
        <Show when={chosen()}>
          {(item) => (
            <section class="curriculum-notes" aria-label="選択項目の関連メモ">
              <h3>{item().fullStatement}</h3>
              <For each={selectedEdges().filter((edge) => edge.data.notes.trim())}>
                {(edge) => (
                  <article>
                    <dl>
                      <div>
                        <dt>origin</dt>
                        <dd>{elements().nodes.find((node) => node.data.id === edge.data.source)?.data.label}</dd>
                      </div>
                      <div>
                        <dt>type</dt>
                        <dd>{edge.data.associationType}</dd>
                      </div>
                      <div>
                        <dt>destination</dt>
                        <dd>{elements().nodes.find((node) => node.data.id === edge.data.target)?.data.label}</dd>
                      </div>
                      <div>
                        <dt>notes</dt>
                        <dd>{edge.data.notes}</dd>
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
