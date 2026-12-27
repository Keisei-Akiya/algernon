import type { JSX } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { Button } from '#platform/ui/button.tsx'

const nodes = [
  { id: 'rights', x: 184, y: 46, title: '権利関係', sub: '契約・物権' },
  { id: 'contract', x: 86, y: 146, title: '契約', sub: '意思表示' },
  { id: 'ownership', x: 280, y: 146, title: '所有権', sub: '物権の中心' },
  { id: 'sale', x: 86, y: 254, title: '売買契約', sub: '契約の一種' },
  { id: 'transfer', x: 280, y: 254, title: '所有権移転', sub: '対抗要件' },
]

export type ConceptMapProps = { onQuiz: () => void; onAll: () => void; onBack: () => void }

export const ConceptMap = (props: ConceptMapProps): JSX.Element => {
  const [selected, setSelected] = createSignal('rights')
  const active = () => nodes.find((node) => node.id === selected()) ?? nodes[0]!
  return (
    <main class="screen concept-screen">
      <button class="text-button" onClick={props.onBack}>
        ‹ 学習対象
      </button>
      <p class="eyebrow">宅地建物取引士 / 概念マップ</p>
      <h1>権利関係</h1>
      <p class="intro">概念を選んで、つながりをたどる</p>
      <div class="map-wrap">
        <svg class="concept-map" viewBox="0 0 368 306" role="img" aria-label="権利関係の概念マップ">
          <g class="links">
            <path d="M184 72 105 124" />
            <path d="M184 72 263 124" />
            <path d="M86 168v56" />
            <path d="M280 168v56" />
            <path d="M115 146h136" />
          </g>
          <g class="map-relations" aria-hidden="true">
            <text x="138" y="101">
              分類
            </text>
            <text x="230" y="101">
              分類
            </text>
            <text x="86" y="205">
              前提
            </text>
            <text x="280" y="205">
              前提
            </text>
            <text x="184" y="142">
              対比
            </text>
          </g>
          {nodes.map((node) => (
            <g
              class={`map-node ${active().id === node.id ? 'active' : ''}`}
              role="button"
              tabindex="0"
              aria-label={node.title}
              onClick={() => setSelected(node.id)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') setSelected(node.id)
              }}
            >
              <rect x={node.x - 68} y={node.y - 26} width="136" height="52" rx="13" />
              <text class="node-title" x={node.x} y={node.y - 2}>
                {node.title}
              </text>
              <text class="node-sub" x={node.x} y={node.y + 15}>
                {node.sub}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <section class="concept-detail" aria-live="polite">
        <p class="eyebrow">選択中の概念</p>
        <h2>{active().title}</h2>
        <p>権利関係を学ぶための基本概念です。関係する制度や要件を整理しましょう。</p>
        <Button onClick={props.onQuiz}>
          この概念の問題を解く <span aria-hidden="true">→</span>
        </Button>
      </section>
      <button class="secondary-button" onClick={props.onAll}>
        全体から解く
      </button>
      <p class="notice">問題は概念で絞り込まず、全体から出題します。</p>
    </main>
  )
}
