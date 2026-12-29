import { render } from '@solidjs/web'
import { App } from '#apps/web/src/app.tsx'
import stylesheet from '#platform/ui/styles.css?inline'

export const mountApp = () => {
  const style = document.createElement('style')
  style.textContent = stylesheet
  document.head.append(style)
  const root = document.getElementById('root')
  if (root !== null) render(() => <App />, root)
}
