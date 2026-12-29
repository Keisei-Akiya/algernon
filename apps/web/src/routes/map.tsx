import { useNavigate } from '@tanstack/solid-router'
import { createEffect } from 'solid-js'

export const MapRoute = () => {
  const navigate = useNavigate()
  createEffect(
    () => true,
    () => void navigate({ to: '/', replace: true }),
  )
  return null
}
