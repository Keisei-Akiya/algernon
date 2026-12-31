import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  RouterProvider,
  useLocation,
} from '@tanstack/solid-router'
import { createEffect, createSignal, onCleanup } from 'solid-js'
import { CloseIcon, MenuIcon, SettingsIcon } from '#platform/ui/icons.tsx'
import { PracticeProvider } from '#apps/web/src/practice-context.tsx'
import { HomeRoute } from '#apps/web/src/routes/home.tsx'
import { MapRoute } from '#apps/web/src/routes/map.tsx'
import { QuizRoute } from '#apps/web/src/routes/quiz.tsx'
import { ResultRoute } from '#apps/web/src/routes/result.tsx'
import { SettingsRoute } from '#apps/web/src/routes/settings.tsx'
import { ExamEditorRoute, NewExamRoute } from '#apps/web/src/routes/exam-editor.tsx'
import { ExamDetailRoute } from '#apps/web/src/routes/exam-detail.tsx'

const RootView = () => {
  const location = useLocation()
  const [open, setOpen] = createSignal(false)
  let trigger: HTMLButtonElement | undefined
  let closeButton: HTMLButtonElement | undefined
  let drawer: HTMLElement | undefined

  createEffect(
    () => location().pathname,
    () => {
      setOpen(false)
    },
  )
  createEffect(
    () => open(),
    (isOpen) => {
      if (isOpen) requestAnimationFrame(() => closeButton?.focus())
    },
  )

  const close = () => {
    setOpen(false)
    queueMicrotask(() => trigger?.focus())
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (!open()) return
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key !== 'Tab' || !drawer) return
    const items = [...drawer.querySelectorAll<HTMLElement>('button:not([disabled]),a[href]')]
    if (event.shiftKey && document.activeElement === items[0]) {
      event.preventDefault()
      items.at(-1)?.focus()
    } else if (!event.shiftKey && document.activeElement === items.at(-1)) {
      event.preventDefault()
      items[0]?.focus()
    }
  }
  document.addEventListener('keydown', onKeyDown)
  onCleanup(() => document.removeEventListener('keydown', onKeyDown))

  return (
    <div class="app-shell">
      <button
        ref={(element) => (trigger = element)}
        class="menu-trigger"
        type="button"
        aria-label="メニューを開く"
        aria-expanded={open() ? 'true' : 'false'}
        aria-controls="side-drawer"
        onClick={() => setOpen(true)}
      >
        <MenuIcon />
      </button>
      <div class={`drawer-backdrop${open() ? ' visible' : ''}`} aria-hidden="true" onClick={close} />
      <nav
        ref={(element) => (drawer = element)}
        class={`side-drawer${open() ? ' open' : ''}`}
        id="side-drawer"
        aria-label="メインメニュー"
        aria-hidden={open() ? 'false' : 'true'}
        inert={!open()}
      >
        <div class="drawer-heading">
          <span class="drawer-brand">algernon</span>
          <button
            ref={(element) => (closeButton = element)}
            class="drawer-close"
            type="button"
            aria-label="メニューを閉じる"
            onClick={close}
          >
            <CloseIcon />
          </button>
        </div>
        <div class="drawer-links">
          <Link
            to="/"
            class={`drawer-link${location().pathname === '/' || location().pathname === '/map' ? ' current' : ''}`}
            aria-current={location().pathname === '/' || location().pathname === '/map' ? 'page' : undefined}
            onClick={close}
          >
            分野
          </Link>
        </div>
        <div class="drawer-foot">
          <Link
            to="/settings"
            class={`settings-button${location().pathname === '/settings' ? ' current' : ''}`}
            aria-label="設定"
            aria-current={location().pathname === '/settings' ? 'page' : undefined}
            onClick={close}
          >
            <SettingsIcon />
          </Link>
        </div>
      </nav>
      <main>
        <Outlet />
      </main>
    </div>
  )
}

const rootRoute = createRootRoute({ component: RootView })
const homeRoute = createRoute({ getParentRoute: () => rootRoute, path: '/', component: HomeRoute })
const mapRoute = createRoute({ getParentRoute: () => rootRoute, path: '/map', component: MapRoute })
const quizRoute = createRoute({ getParentRoute: () => rootRoute, path: '/quiz', component: QuizRoute })
const resultRoute = createRoute({ getParentRoute: () => rootRoute, path: '/result', component: ResultRoute })
const settingsRoute = createRoute({ getParentRoute: () => rootRoute, path: '/settings', component: SettingsRoute })
const examDetailRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/exams/$examId',
  component: ExamDetailRoute,
})
const editExamRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/exams/$examId/edit',
  component: ExamEditorRoute,
})
const newExamRoute = createRoute({ getParentRoute: () => rootRoute, path: '/exams/new', component: NewExamRoute })
const router = createRouter({
  routeTree: rootRoute.addChildren([
    homeRoute,
    mapRoute,
    quizRoute,
    resultRoute,
    settingsRoute,
    examDetailRoute,
    editExamRoute,
    newExamRoute,
  ]),
})

export const App = () => (
  <PracticeProvider>
    <RouterProvider router={router} />
  </PracticeProvider>
)
