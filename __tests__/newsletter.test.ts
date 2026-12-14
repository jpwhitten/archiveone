import { isValidEmail, normaliseEmail, subscribe, type NewsletterDeps } from '@/lib/newsletter'

describe('newsletter email checks', () => {
  it('trims and lower-cases what was typed', () => {
    expect(normaliseEmail('  Sarah@Example.COM ')).toBe('sarah@example.com')
    expect(normaliseEmail(undefined)).toBe('')
    expect(normaliseEmail(42)).toBe('')
  })

  it('accepts ordinary addresses', () => {
    for (const ok of ['sarah@example.com', 'a.b+prints@mail.example.co.uk']) expect(isValidEmail(ok)).toBe(true)
  })

  it('rejects things that are not addresses', () => {
    const tooLong = `${'a'.repeat(250)}@example.com`
    for (const bad of ['', 'sarah', 'sarah@', '@example.com', 'sarah@example', 'sa rah@example.com', 'a@b@example.com', tooLong]) {
      expect(isValidEmail(bad)).toBe(false)
    }
  })
})

describe('subscribe', () => {
  function deps(over: Partial<NewsletterDeps> = {}) {
    const calls = { saved: [] as string[], notified: [] as [string, string][] }
    const d: NewsletterDeps = {
      saveContact: async email => { calls.saved.push(email) },
      notifyOwner: async (email, reason) => { calls.notified.push([email, reason]); return true },
      ...over,
    }
    return { d, calls }
  }

  it('saves the contact and leaves the owner alone', async () => {
    const { d, calls } = deps()
    expect(await subscribe('sarah@example.com', d)).toBe('saved')
    expect(calls.saved).toEqual(['sarah@example.com'])
    expect(calls.notified).toEqual([])
  })

  it('emails the owner the address when the contact list refuses it', async () => {
    const { d, calls } = deps({
      saveContact: async () => { throw new Error('restricted_api_key: This API key is restricted to only send emails') },
    })
    expect(await subscribe('sarah@example.com', d)).toBe('forwarded')
    expect(calls.notified).toEqual([['sarah@example.com', 'restricted_api_key: This API key is restricted to only send emails']])
  })

  it('reports failure when the sign-up can be neither saved nor forwarded', async () => {
    const refuse = async () => { throw new Error('down') }
    expect(await subscribe('s@example.com', deps({ saveContact: refuse, notifyOwner: async () => false }).d)).toBe('failed')
    expect(await subscribe('s@example.com', deps({ saveContact: refuse, notifyOwner: refuse as never }).d)).toBe('failed')
  })
})
