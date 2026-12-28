import type { JSX } from '@solidjs/web'
import { createSignal } from 'solid-js'
import { Button } from '#platform/ui/button.tsx'

const nodes = [
  {
    id: 'cloud',
    x: 184,
    y: 50,
    title: 'クラウド',
    sub: 'AZ-900 見本',
    summary: 'インターネット経由で利用する、共有可能なコンピューティング資源。',
  },
  {
    id: 'services',
    x: 92,
    y: 150,
    title: 'Azure サービス',
    sub: '提供形態',
    summary: 'Microsoft Azure が提供する、用途に応じて組み合わせるクラウド機能。',
  },
  {
    id: 'responsibility',
    x: 276,
    y: 150,
    title: '責任共有',
    sub: '役割分担',
    summary: 'クラウド事業者と利用者が、サービスに応じて管理責任を分担する考え方。',
  },
  {
    id: 'iaas',
    x: 92,
    y: 250,
    title: 'IaaS',
    sub: '基盤を利用',
    summary: '仮想マシンなどの基盤を借り、OS やアプリケーションを利用者が管理する形態。',
  },
  {
    id: 'paas',
    x: 276,
    y: 250,
    title: 'PaaS',
    sub: '基盤を管理',
    summary: 'アプリ実行基盤を利用し、利用者は主にアプリケーションを管理する形態。',
  },
]

export type ConceptMapProps = { onQuiz: () => void; onAll: () => void; onBack: () => void }

export const ConceptMap = (props: ConceptMapProps): JSX.Element => {
  const [selected, setSelected] = createSignal('cloud')
  const active = () => nodes.find((node) => node.id === selected()) ?? nodes[0]!
  return (
    <main class="screen concept-screen">
      <button class="text-button" onClick={props.onBack}>
        ‹ 学習対象
      </button>
      <h1>クラウドの基本</h1>
      <p class="map-sample-note">AZ-900 の学習マップ見本</p>
      <div class="map-wrap">
        <svg class="concept-map" viewBox="0 0 368 300" role="img" aria-label="AZ-900 見本のクラウド概念マップ">
          <g class="links">
            <path d="M158 70 116 126" />
            <path d="M210 70 252 126" />
            <path d="M92 174v52" />
            <path d="M276 174v52" />
            <path d="M154 150h60" />
          </g>
          <g class="map-relations" aria-hidden="true">
            <g class="relation" transform="translate(138 96)">
              <rect x="-19" y="-9" width="38" height="18" rx="4" />
              <text y="4">分類</text>
            </g>
            <g class="relation" transform="translate(230 96)">
              <rect x="-19" y="-9" width="38" height="18" rx="4" />
              <text y="4">分類</text>
            </g>
            <g class="relation" transform="translate(136 202)">
              <rect x="-19" y="-9" width="38" height="18" rx="4" />
              <text y="4">前提</text>
            </g>
            <g class="relation" transform="translate(232 202)">
              <rect x="-19" y="-9" width="38" height="18" rx="4" />
              <text y="4">前提</text>
            </g>
            <g class="relation" transform="translate(184 142)">
              <rect x="-19" y="-9" width="38" height="18" rx="4" />
              <text y="4">対比</text>
            </g>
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
              <rect x={node.x - 61} y={node.y - 24} width="122" height="48" rx="12" />
              <text class="node-title" x={node.x} y={node.y - 2}>
                {node.title}
              </text>
              <text class="node-sub" x={node.x} y={node.y + 14}>
                {node.sub}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <section class="concept-detail" aria-live="polite">
        <h2>{active().title}</h2>
        <p class="concept-summary">{active().summary}</p>
        <Button onClick={props.onQuiz}>この概念の問題を解く</Button>
      </section>
      <button class="secondary-button" onClick={props.onAll}>
        全体から解く
      </button>
      <p class="notice">問題は概念では絞り込まれず、AZ-900とは関係のない架空の内容です。</p>
    </main>
  )
}
