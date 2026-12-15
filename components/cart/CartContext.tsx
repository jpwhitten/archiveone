'use client'

import { createContext, useCallback, useContext, useMemo, useState, useSyncExternalStore } from 'react'
import { createLocalStore } from '@/lib/local-store'
import { MAX_QUANTITY } from '@/lib/checkout'
import type { CartItem } from '@/lib/types'
import { cartItemKey } from '@/lib/types'

interface CartState { items: CartItem[] }

type CartAction =
  | { type: 'ADD_ITEM'; item: CartItem }
  | { type: 'SET_QUANTITY'; key: string; quantity: number }
  | { type: 'REMOVE_ITEM'; key: string }
  | { type: 'CLEAR' }
  /** The current prices, by Stripe price id, when the shop's prices have changed since. */
  | { type: 'SET_PRICES'; prices: { stripePriceId: string; price: number }[] }

export function cartReducer(state: CartState, action: CartAction): CartState {
  switch (action.type) {
    case 'ADD_ITEM': {
      const key = cartItemKey(action.item)
      const addQty = action.item.quantity > 0 ? action.item.quantity : 1
      const existing = state.items.find(i => cartItemKey(i) === key)
      if (existing) {
        return {
          items: state.items.map(i =>
            cartItemKey(i) === key ? { ...i, quantity: Math.min(MAX_QUANTITY, i.quantity + addQty) } : i
          ),
        }
      }
      return { items: [...state.items, { ...action.item, quantity: Math.min(MAX_QUANTITY, addQty) }] }
    }
    case 'SET_QUANTITY': {
      if (action.quantity <= 0) {
        return { items: state.items.filter(i => cartItemKey(i) !== action.key) }
      }
      return {
        items: state.items.map(i =>
          cartItemKey(i) === action.key ? { ...i, quantity: Math.min(MAX_QUANTITY, action.quantity) } : i
        ),
      }
    }
    case 'REMOVE_ITEM':
      return { items: state.items.filter(i => cartItemKey(i) !== action.key) }
    case 'CLEAR':
      return state.items.length === 0 ? state : { items: [] }
    case 'SET_PRICES': {
      const prices = new Map(action.prices.map(p => [p.stripePriceId, p.price]))
      return {
        items: state.items.map(i => {
          const price = prices.get(i.stripePriceId)
          return price != null && price !== i.price ? { ...i, price } : i
        }),
      }
    }
    default:
      return state
  }
}

interface CartContextValue {
  items: CartItem[]
  isOpen: boolean
  openCart: () => void
  closeCart: () => void
  addItem: (item: CartItem) => void
  setQuantity: (key: string, quantity: number) => void
  removeItem: (key: string) => void
  clearCart: () => void
  setPrices: (prices: { stripePriceId: string; price: number }[]) => void
  total: number
  count: number
}

const CartContext = createContext<CartContextValue | null>(null)

const EMPTY: CartItem[] = []

/** A saved cart, tidied: anything unreadable is dropped and repeated lines are merged. */
export function parseSavedCart(raw: unknown): CartItem[] {
  if (!Array.isArray(raw)) return EMPTY
  return raw
    .filter((i): i is CartItem =>
      typeof i === 'object' && i !== null &&
      typeof i.photoId === 'string' && typeof i.stripePriceId === 'string' && typeof i.price === 'number'
    )
    .reduce<CartState>((state, item) => cartReducer(state, { type: 'ADD_ITEM', item: { ...item, quantity: item.quantity || 1 } }), { items: [] })
    .items
}

const store = createLocalStore<CartItem[]>('archiveone-cart', EMPTY, parseSavedCart)

export function CartProvider({ children }: { children: React.ReactNode }) {
  const items = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getServerSnapshot)
  const [isOpen, setIsOpen] = useState(false)

  const dispatch = useCallback((action: CartAction) => {
    store.set(prev => cartReducer({ items: prev }, action).items)
  }, [])

  const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const count = items.reduce((sum, i) => sum + i.quantity, 0)

  const openCart = useCallback(() => setIsOpen(true), [])
  const closeCart = useCallback(() => setIsOpen(false), [])
  const addItem = useCallback((item: CartItem) => dispatch({ type: 'ADD_ITEM', item }), [dispatch])
  const setQuantity = useCallback((key: string, quantity: number) => dispatch({ type: 'SET_QUANTITY', key, quantity }), [dispatch])
  const removeItem = useCallback((key: string) => dispatch({ type: 'REMOVE_ITEM', key }), [dispatch])
  const clearCart = useCallback(() => dispatch({ type: 'CLEAR' }), [dispatch])
  const setPrices = useCallback(
    (prices: { stripePriceId: string; price: number }[]) => dispatch({ type: 'SET_PRICES', prices }),
    [dispatch]
  )

  const value = useMemo(
    () => ({ items, isOpen, openCart, closeCart, addItem, setQuantity, removeItem, clearCart, setPrices, total, count }),
    [items, isOpen, openCart, closeCart, addItem, setQuantity, removeItem, clearCart, setPrices, total, count]
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const ctx = useContext(CartContext)
  if (!ctx) throw new Error('useCart must be used within CartProvider')
  return ctx
}
