import { condition, defineQuery, defineUpdate, proxyActivities, setHandler } from '@temporalio/workflow'
import type * as activities from '#tooling/issue-delivery/activities.ts'
import {
  applyEvent,
  assertEvent,
  initialState,
  isEvent,
  type DeliveryState,
  type IssueRef,
} from '#tooling/issue-delivery/model.ts'

const { cleanupLocalBranch } = proxyActivities<typeof activities>({
  startToCloseTimeout: '2 minutes',
  retry: { maximumAttempts: 3 },
})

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
  if (state.pr) {
    const cleanup = await cleanupLocalBranch(state.pr.number, state.pr.sha).catch(
      (error: unknown) =>
        `failed: ${error instanceof Error && error.cause instanceof Error ? error.cause.message : String(error)}`,
    )
    state = { ...state, cleanup }
  }
  return state
}
