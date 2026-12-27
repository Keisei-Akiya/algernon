import { NativeConnection, Worker } from '@temporalio/worker'

const connection = await NativeConnection.connect({ address: process.env['TEMPORAL_ADDRESS'] ?? 'localhost:7233' })
const worker = await Worker.create({
  connection,
  namespace: process.env['TEMPORAL_NAMESPACE'] ?? 'default',
  taskQueue: 'issue-delivery',
  workflowsPath: new URL('./workflow.ts', import.meta.url).pathname,
  maxConcurrentWorkflowTaskExecutions: 2,
})
await worker.run()
