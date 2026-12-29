// Serves the built site from memory, at the root of a domain; see Dockerfile.
const dist = `${import.meta.dir}/dist`;
const routes: Record<string, Response> = {};

for (const path of new Bun.Glob('**/*').scanSync(dist)) {
  const file = Bun.file(`${dist}/${path}`);
  const route = `/${path.replace(/(^|\/)index\.html$/, '$1')}`;
  routes[route] = new Response(await file.bytes(), {
    headers: {
      'Content-Type': file.type,
      // Files with a hash in their name never change; the rest is asked for again.
      'Cache-Control': path.startsWith('_astro/')
        ? 'public, max-age=31536000, immutable'
        : 'no-cache',
    },
  });
  if (route !== '/' && route.endsWith('/')) {
    routes[route.slice(0, -1)] = new Response(null, { status: 301, headers: { Location: route } });
  }
}

const missing = await Bun.file(`${dist}/404.html`).bytes();
const server = Bun.serve({
  port: process.env.PORT ?? 3000,
  routes,
  fetch: () =>
    new Response(missing, { status: 404, headers: { 'Content-Type': 'text/html;charset=utf-8' } }),
});
console.log(`Serving ${Object.keys(routes).length} addresses on ${server.url}`);
// As the first process of a container, Bun is not stopped by the default action of a signal.
process.on('SIGTERM', () => process.exit());
