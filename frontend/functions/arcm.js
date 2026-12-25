const noCache = { 'Cache-Control': 'no-store' }
const tunnelUrl = /^https:\/\/[a-z0-9-]+\.trycloudflare\.com\/?$/

async function redirect({ env }) {
 let target
 try {
  target = await env.ARCM_TUNNEL?.get('current-url')
 } catch {
  return new Response('ARCM no está disponible en este momento.', { status: 503, headers: noCache })
 }
 if (!target || !tunnelUrl.test(target)) {
  return new Response('ARCM está iniciando. Intenta de nuevo en unos minutos.', { status: 503, headers: noCache })
 }
 return new Response(null, { status: 302, headers: { ...noCache, Location: new URL(target).href } })
}

export const onRequestGet = redirect
export const onRequestHead = redirect
