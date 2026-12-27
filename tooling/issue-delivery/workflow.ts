import { condition, defineQuery, defineUpdate, setHandler } from '@temporalio/workflow'
import {
  applyEvent,
  assertEvent,
  initialState,
  isEvent,
  type DeliveryState,
  type IssueRef,
} from '#tooling/issue-delivery/model.ts'

export const getDeliveryState = defineQuery<DeliveryState>('getDeliveryState')
export const submitDeliveryEvent = defineUpdate<DeliveryState, [unknown]>('submitDeliveryEvent')

export const issueDelivery = async (issue: IssueRef): Promise<DeliveryState> => {
  let state = initialState(issue)
  setHandler(getDeliveryState, () => state)
  setHandler(
    submitDeliveryEvent,
    (input) => {
      if (!isEvent(input)) throw new Error('invalid event payload')
      state = applyEvent(state, input)
      return state
    },
    {
      validator: (input) => {
        if (!isEvent(input)) throw new Error('invalid event payload')
        assertEvent(state, input)
      },
    },
  )
  await condition(() => state.phase === 'complete')
  return state
}
