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
import { PracticeProvider } from '#apps/web/src/practice-context.tsx'
import { HomeRoute } from '#apps/web/src/routes/home.tsx'
import { MapRoute } from '#apps/web/src/routes/map.tsx'
import { QuizRoute } from '#apps/web/src/routes/quiz.tsx'
import { ResultRoute } from '#apps/web/src/routes/result.tsx'
import { SettingsRoute } from '#apps/web/src/routes/settings.tsx'

const MenuIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 6h16M4 12h16M4 18h16" />
  </svg>
)
const CloseIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="m6 6 12 12M18 6 6 18" />
  </svg>
)
const SettingsIcon = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 8.25a3.75 3.75 0 1 0 0 7.5 3.75 3.75 0 0 0 0-7.5Z" />
    <path d="M19.4 13.6a7.7 7.7 0 0 0 0-3.2l1.4-1.1-1.5-2.6-1.7.6a7.6 7.6 0 0 0-2.8-1.6L14.5 4h-3l-.3 1.7a7.6 7.6 0 0 0-2.8 1.6l-1.7-.6-1.5 2.6 1.4 1.1a7.7 7.7 0 0 0 0 3.2l-1.4 1.1 1.5 2.6 1.7-.6a7.6 7.6 0 0 0 2.8 1.6l.3 1.7h3l.3-1.7a7.6 7.6 0 0 0 2.8-1.6l1.7.6 1.5-2.6-1.4-1.1Z" />
  </svg>
)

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
      <header class="topbar">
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
        <Link to="/" class="brand">
          algernon
        </Link>
      </header>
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
            class={`drawer-link${location().pathname === '/' ? ' current' : ''}`}
            aria-current={location().pathname === '/' ? 'page' : undefined}
            onClick={close}
          >
            学習対象
          </Link>
          <Link
            to="/map"
            class={`drawer-link${location().pathname === '/map' ? ' current' : ''}`}
            aria-current={location().pathname === '/map' ? 'page' : undefined}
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
const router = createRouter({
  routeTree: rootRoute.addChildren([homeRoute, mapRoute, quizRoute, resultRoute, settingsRoute]),
})

export const App = () => (
  <PracticeProvider>
    <RouterProvider router={router} />
  </PracticeProvider>
)
