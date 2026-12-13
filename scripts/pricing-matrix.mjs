// Retail prices (what the customer pays) in GBP pence, INCLUDING a shipping buffer
// (we sell with free shipping). 3500 = £35.00. Edit to taste — each price must clear:
// provider base cost + shipping + Stripe fee (~1.5% + 25p) + your margin.
// `npm run check-prodigi` shows Prodigi's cost next to each of these.

export const FRAMES = ['Unframed', 'Black', 'White', 'Natural']

export const SIZES = ['A4', 'A3', 'A2', 'A1']
export const PRICING = {
  A4: { Unframed: 3500, Black: 6500, White: 6500, Natural: 7000 },
  A3: { Unframed: 5500, Black: 9000, White: 9000, Natural: 9500 },
  A2: { Unframed: 8000, Black: 13000, White: 13000, Natural: 14000 },
  A1: { Unframed: 12000, Black: 18500, White: 18500, Natural: 20000 },
}

// Square photos sell these instead of A-series.
export const SQUARE_SIZES = ['20×20', '30×30', '40×40', '50×50']
export const SQUARE_PRICING = {
  '20×20': { Unframed: 4500, Black: 9000, White: 9000, Natural: 9500 },
  '30×30': { Unframed: 5500, Black: 10500, White: 10500, Natural: 11000 },
  '40×40': { Unframed: 7500, Black: 14500, White: 14500, Natural: 15000 },
  '50×50': { Unframed: 9500, Black: 18000, White: 18000, Natural: 18500 },
}
