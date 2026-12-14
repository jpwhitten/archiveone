/** The short reference customers see on the success page and in their emails. */
export function orderRefFor(sessionId: string): string {
  return sessionId.slice(-8).toUpperCase()
}
