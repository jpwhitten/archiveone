import { cropAxis, cropFamily, cropLoss, isFullRect, sheetRatio, sheetWindow, trimFor, usesCrop, visibleRect, FULL_RECT } from '@/lib/print-crop'

const A = Math.SQRT1_2 // portrait A-series paper

const centreX = (r: { left: number; width: number }) => r.left + r.width / 2
const centreY = (r: { top: number; height: number }) => r.top + r.height / 2

describe('sheetRatio', () => {
  it('turns the paper to match the photo', () => {
    expect(sheetRatio(0.8, 'a')).toBeCloseTo(0.7071, 4)
    expect(sheetRatio(1.5, 'a')).toBeCloseTo(1.4142, 4)
    expect(sheetRatio(1.02, 'square')).toBe(1)
    expect(sheetRatio(1.5, '3:2')).toBe(1.5)
    expect(sheetRatio(2 / 3, '3:2')).toBeCloseTo(2 / 3, 6)
    // A 3:2 photo on 3:2 paper loses nothing, so there is no crop to move.
    expect(cropAxis(1.5, sheetRatio(1.5, '3:2'))).toBeNull()
  })
})

describe('cropAxis and cropLoss', () => {
  it('cuts the sides of a photo wider than the paper', () => {
    expect(cropAxis(0.8, A)).toBe('x') // 4:5
    expect(cropLoss(0.8, A)).toBeCloseTo(0.116, 3)
    expect(cropAxis(0.75, A)).toBe('x') // 3:4
  })

  it('cuts the top and bottom of a photo narrower than the paper', () => {
    expect(cropAxis(2 / 3, A)).toBe('y')
    expect(cropLoss(2 / 3, A)).toBeCloseTo(0.057, 3)
    expect(cropAxis(1.5, Math.SQRT2)).toBe('x') // the same photo on its side
  })

  it('cuts nothing from a photo that is the paper’s shape', () => {
    expect(cropAxis(1, 1)).toBeNull()
    expect(cropAxis(0.7071, A)).toBeNull()
    expect(cropAxis(1.02, 1)).toBeNull() // a sliver: not worth moving
    expect(cropLoss(1, 1)).toBe(0)
  })
})

describe('sheetWindow', () => {
  it('is centred by default', () => {
    const w = sheetWindow(0.8, A)
    expect(centreX(w)).toBeCloseTo(0.5)
    expect(w.width).toBeCloseTo(A / 0.8)
    expect(w.height).toBe(1)
  })

  it('runs from one edge to the other', () => {
    expect(sheetWindow(0.8, A, 0).left).toBe(0)
    const right = sheetWindow(0.8, A, 100)
    expect(right.left + right.width).toBeCloseTo(1)
    expect(sheetWindow(2 / 3, A, 0).top).toBe(0)
    const bottom = sheetWindow(2 / 3, A, 100)
    expect(bottom.top + bottom.height).toBeCloseTo(1)
  })

  it('ignores positions outside 0–100', () => {
    expect(sheetWindow(0.8, A, -20)).toEqual(sheetWindow(0.8, A, 0))
    expect(sheetWindow(0.8, A, 400)).toEqual(sheetWindow(0.8, A, 100))
  })
})

describe('trimFor', () => {
  it('leaves a centred photo whole', () => {
    expect(trimFor(0.8, A, 50)).toEqual(FULL_RECT)
    expect(trimFor(0.8, A, undefined)).toEqual(FULL_RECT)
    expect(isFullRect(trimFor(1, 1, 80))).toBe(true)
  })

  it('stays inside the photo and never gives up more than the paper would', () => {
    for (const ratio of [0.8, 0.75, 2 / 3, 1.5, 1.33]) {
      const sheet = sheetRatio(ratio, 'a')
      for (const position of [0, 10, 35, 50, 65, 90, 100]) {
        const trim = trimFor(ratio, sheet, position)
        const window = sheetWindow(ratio, sheet, position)
        expect(trim.left).toBeGreaterThanOrEqual(0)
        expect(trim.top).toBeGreaterThanOrEqual(0)
        expect(trim.left + trim.width).toBeLessThanOrEqual(1 + 1e-9)
        expect(trim.top + trim.height).toBeLessThanOrEqual(1 + 1e-9)
        expect(trim.width).toBeGreaterThanOrEqual(window.width - 1e-9)
        expect(trim.height).toBeGreaterThanOrEqual(window.height - 1e-9)
      }
    }
  })

  // The whole point: the lab crops from the centre of the trimmed file, and that must
  // land exactly on the crop that was asked for.
  it('makes the lab’s centred crop land on the wanted window', () => {
    for (const ratio of [0.8, 0.75, 2 / 3, 1.5, 1.33, 1.1]) {
      const sheet = sheetRatio(ratio, ratio > 0.9 && ratio < 1.2 ? 'square' : 'a')
      for (const position of [0, 20, 50, 70, 100]) {
        const printed = visibleRect(ratio, trimFor(ratio, sheet, position), sheet)
        const wanted = sheetWindow(ratio, sheet, position)
        expect(printed.left).toBeCloseTo(wanted.left, 9)
        expect(printed.top).toBeCloseTo(wanted.top, 9)
        expect(printed.width).toBeCloseTo(wanted.width, 9)
        expect(printed.height).toBeCloseTo(wanted.height, 9)
      }
    }
  })
})

describe('visibleRect', () => {
  it('matches a plain centred crop when nothing is trimmed', () => {
    const v = visibleRect(0.8, undefined, A)
    expect(v).toEqual(visibleRect(0.8, FULL_RECT, A))
    expect(centreX(v)).toBeCloseTo(0.5)
    expect(v.width).toBeCloseTo(A / 0.8)
  })

  it('keeps a mount’s narrower opening centred on the same point as the sheet', () => {
    const trim = trimFor(0.8, A, 20)
    const sheet = visibleRect(0.8, trim, A)
    const mount = visibleRect(0.8, trim, 0.6235) // A3 mount opening
    expect(centreX(mount)).toBeCloseTo(centreX(sheet))
    expect(mount.width).toBeLessThan(sheet.width)
    expect(mount.height).toBe(1)
  })

  it('always has the opening’s shape', () => {
    for (const [ratio, position, opening] of [[2 / 3, 0, 0.6235], [2 / 3, 100, A], [0.8, 30, 0.608], [1.5, 80, 1 / 0.648]]) {
      const v = visibleRect(ratio, trimFor(ratio, sheetRatio(ratio, 'a'), position), opening)
      expect((ratio * v.width) / v.height).toBeCloseTo(opening, 9)
      expect(centreY(v)).toBeGreaterThan(0)
    }
  })
})

describe('photos sold in more than one family', () => {
  const both = ['20×30', '20×30', '30×45', 'A4', 'A3']

  it('cuts the crop for the family that trims the photo', () => {
    expect(cropFamily(2 / 3, both)).toBe('a') // a 3:2 photo: 3:2 fits, A sizes trim
    expect(cropFamily(1.5, both)).toBe('a')
    expect(cropFamily(0.8, ['A4', 'A3'])).toBe('a')
    expect(cropFamily(1.5, ['20×30'])).toBe('3:2') // nothing to cut: keeps its only family
    expect(cropFamily(undefined, both)).toBe('3:2')
  })

  it('prints 3:2 sizes from the whole master and A sizes from the crop', () => {
    expect(usesCrop('20×30', 2 / 3, both)).toBe(false)
    expect(usesCrop('A3', 2 / 3, both)).toBe(true)
    expect(usesCrop('A3', 0.8, ['A4', 'A3'])).toBe(true)
  })
})
