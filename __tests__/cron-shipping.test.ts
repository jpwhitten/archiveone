/** @jest-environment node */
import { GET } from '../app/api/cron/shipping/route'
import { openProdigiSessions, syncOrderShipping } from '../lib/shipping-sync-live'
import { alertOwner } from '../lib/alerts'
import { orderRefFor } from '../lib/order-ref'

jest.mock('../lib/shipping-sync-live', () => ({ openProdigiSessions: jest.fn(), syncOrderShipping: jest.fn() }))
jest.mock('../lib/alerts', () => ({ ...jest.requireActual('../lib/alerts'), alertOwner: jest.fn() }))

const env = { ...process.env }
const run = () => GET(new Request('https://www.archiveone.studio/api/cron/shipping', { headers: { authorization: 'Bearer cron-secret' } }))

beforeEach(() => {
  jest.clearAllMocks()
  process.env.CRON_SECRET = 'cron-secret'
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  process.env = { ...env }
  jest.restoreAllMocks()
})

test('a clean run sends nothing', async () => {
  ;(openProdigiSessions as jest.Mock).mockResolvedValue(['cs_a'])
  ;(syncOrderShipping as jest.Mock).mockResolvedValue('nothing-new')
  expect((await run()).status).toBe(200)
  expect(alertOwner).not.toHaveBeenCalled()
})

test('orders it could not check are named in one alert a day, and the rest still run', async () => {
  ;(openProdigiSessions as jest.Mock).mockResolvedValue(['cs_bad', 'cs_good'])
  ;(syncOrderShipping as jest.Mock).mockImplementation(async (id: string) => {
    if (id === 'cs_bad') throw new Error('Prodigi 401')
    return 'nothing-new'
  })
  const res = await run()
  expect(res.status).toBe(500)
  expect(syncOrderShipping).toHaveBeenCalledTimes(2)
  const alert = (alertOwner as jest.Mock).mock.calls[0][0]
  expect(alert.lines[0]).toContain(orderRefFor('cs_bad'))
  expect(alert.once).toMatch(/^cron-shipping-failed\//)
})

test('if the open orders cannot be read, the owner is told it did not run', async () => {
  ;(openProdigiSessions as jest.Mock).mockRejectedValue(new Error('Unauthorized - Session not found'))
  expect((await run()).status).toBe(500)
  expect((alertOwner as jest.Mock).mock.calls[0][0].subject).toBe('The daily shipping check could not run')
})
