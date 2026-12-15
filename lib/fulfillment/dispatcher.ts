import type { FulfilmentOrder, FulfilmentProvider, FulfilmentResult } from './types'
import { regionForCountry } from '@/lib/delivery-region'

interface DispatchDeps {
  artelo?: FulfilmentProvider
  prodigi?: FulfilmentProvider
  email?: FulfilmentProvider
  arteloEnabled?: boolean
  prodigiEnabled?: boolean
}

export async function dispatch(
  order: FulfilmentOrder,
  deps: DispatchDeps = {}
): Promise<FulfilmentResult> {
  // Default providers are imported dynamically so the jsdom test environment never loads
  // 'resend' (which needs TextEncoder) at module-eval time. Injected deps bypass these entirely.
  const artelo = deps.artelo ?? (await import('./artelo')).arteloProvider
  const prodigi = deps.prodigi ?? (await import('./prodigi')).prodigiProvider
  const email = deps.email ?? (await import('./email')).emailProvider
  const arteloEnabled = deps.arteloEnabled ?? process.env.ARTELO_ENABLED === 'true'
  const prodigiEnabled = deps.prodigiEnabled ?? process.env.PRODIGI_ENABLED === 'true'

  // North America → Artelo; everywhere else → Prodigi. Each country has exactly one automated
  // provider, so a failed submission can only ever fall through to the manual email.
  let automated: FulfilmentProvider | undefined
  // The same split the shop's preview uses to pick which frame to show.
  if (regionForCountry(order.country) === 'na') {
    if (arteloEnabled) automated = artelo
  } else if (prodigiEnabled) {
    automated = prodigi
  }
  if (!automated) return email.submit(order)

  const res = await automated.submit(order)
  if (res.ok) return res
  // Say why, in the logs and in the manual email — otherwise a refused order looks like a normal manual one.
  console.error(`Fulfilment via ${res.provider} failed for ${order.sessionId}, falling back to manual email: ${res.error}`)
  return email.submit({ ...order, fallbackReason: `${res.provider}: ${res.error}` })
}
