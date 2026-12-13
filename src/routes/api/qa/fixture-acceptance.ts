import { createFileRoute } from '@tanstack/react-router';

export const Route = createFileRoute('/api/qa/fixture-acceptance')({
  server: { handlers: { POST: async ({ request }) => {
    if (process.env.DF_INDEPENDENT === "true") return new Response(null, {status: 404});
    const { handleFixtureAcceptance } = await import('@/lib/qa/fixture-acceptance.server');
    return handleFixtureAcceptance(request);
  } } },
});
