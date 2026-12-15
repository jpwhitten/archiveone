import { claimDecision, CLAIM_TIMEOUT_MS } from '../lib/sanity/orders'

jest.mock('../lib/sanity/client', () => ({ sanityWriteClient: {}, sanityClient: {} }))
jest.mock('next-sanity', () => ({ groq: String.raw }))

describe('claimDecision', () => {
  const now = Date.parse('2026-12-15T12:00:00Z')
  const ago = (ms: number) => new Date(now - ms).toISOString()

  it('processes a session with no record', () => {
    expect(claimDecision(null, now)).toBe('process')
  })

  it('leaves finished orders alone, including ones recorded before claims existed', () => {
    for (const status of ['submitted', 'manual', 'failed', 'shipped', 'cancelled'] as const) {
      expect(claimDecision({ status }, now)).toBe('done')
    }
    expect(claimDecision({}, now)).toBe('done')
  })

  it('waits while another delivery holds a fresh claim', () => {
    expect(claimDecision({ status: 'processing', claimedAt: ago(10_000) }, now)).toBe('busy')
  })

  it('takes over a claim abandoned by a delivery that crashed', () => {
    expect(claimDecision({ status: 'processing', claimedAt: ago(CLAIM_TIMEOUT_MS) }, now)).toBe('process')
    expect(claimDecision({ status: 'processing' }, now)).toBe('process')
  })
})
