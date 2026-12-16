// Which Prodigi environment the site talks to, and with which key.
//
// Sandbox and live use different hosts AND different keys, so each has its own variable:
// PRODIGI_SANDBOX_API_KEY while PRODIGI_SANDBOX=true, PRODIGI_API_KEY otherwise. Going live
// is then just turning PRODIGI_SANDBOX off; a live key is never sent to the sandbox or back.
const LIVE_BASE = 'https://api.prodigi.com/v4.0'
const SANDBOX_BASE = 'https://api.sandbox.prodigi.com/v4.0'

export function prodigiIsSandbox(): boolean {
  return process.env.PRODIGI_SANDBOX === 'true'
}

export function prodigiBaseUrl(): string {
  return prodigiIsSandbox() ? SANDBOX_BASE : LIVE_BASE
}

/** The variable that holds the key for the current environment, for error messages. */
export function prodigiApiKeyName(): 'PRODIGI_SANDBOX_API_KEY' | 'PRODIGI_API_KEY' {
  return prodigiIsSandbox() ? 'PRODIGI_SANDBOX_API_KEY' : 'PRODIGI_API_KEY'
}

/** The key for the current environment, or undefined if that one is not set. */
export function prodigiApiKey(): string | undefined {
  return process.env[prodigiApiKeyName()] || undefined
}
