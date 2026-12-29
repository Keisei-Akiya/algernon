import { type ComponentProps } from '@solidjs/web'
import { Button as PrimitiveButton } from '@ui-sdk/solid/button'

export const Button = (props: ComponentProps<typeof PrimitiveButton>) => (
  <PrimitiveButton {...props} class="primary-button" />
)
