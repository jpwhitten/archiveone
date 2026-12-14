// Newsletter sign-up: the decision logic, kept apart from Resend so it can be tested.
// newsletter-live.ts connects it to the real service.

export function normaliseEmail(input: unknown): string {
  return typeof input === 'string' ? input.trim().toLowerCase() : ''
}

/** Deliberately loose: one @, a dot in the domain, no spaces. The mail provider is the real judge. */
export function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)
}

export interface NewsletterDeps {
  /** Saves the address as a contact. Throws with a reason if the mail provider refuses. */
  saveContact(email: string): Promise<void>
  /** Tells the shop owner about a sign-up that could not be saved. Resolves false if that is not possible. */
  notifyOwner(email: string, reason: string): Promise<boolean>
}

export type SubscribeOutcome =
  | 'saved' // in the contact list
  | 'forwarded' // could not be saved, so the owner was emailed the address instead
  | 'failed'

/**
 * Never loses a sign-up quietly: if the contact list rejects it (for example the API key is
 * only allowed to send email), the address is emailed to the owner to add by hand.
 */
export async function subscribe(email: string, deps: NewsletterDeps): Promise<SubscribeOutcome> {
  let reason: string
  try {
    await deps.saveContact(email)
    return 'saved'
  } catch (err) {
    reason = err instanceof Error ? err.message : String(err)
  }
  try {
    return (await deps.notifyOwner(email, reason)) ? 'forwarded' : 'failed'
  } catch {
    return 'failed'
  }
}
