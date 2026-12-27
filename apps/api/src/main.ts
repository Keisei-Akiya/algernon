export default {
  fetch: (_request: Request): Response =>
    new Response('algernon ok', { headers: { 'content-type': 'text/plain; charset=utf-8' } }),
}
