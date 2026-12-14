// Every size and frame a print variant can have. The Studio only accepts these values, so a
// size added to the pricing matrix must be added here too (a test checks they match).
export const PRINT_SIZES = ['A4', 'A3', 'A2', 'A1', '20×20', '30×30', '40×40', '50×50'] as const
export const FRAME_STYLES = ['Unframed', 'Black', 'White', 'Natural'] as const

export type PrintSize = (typeof PRINT_SIZES)[number]
export type FrameStyle = (typeof FRAME_STYLES)[number]
