import { type ComponentProps } from '@solidjs/web'
import * as InputPrimitive from '@ui-sdk/solid/input'

export type InputProps = ComponentProps<typeof InputPrimitive.Input>

export const Input = (props: InputProps) => <InputPrimitive.Input {...props} />
