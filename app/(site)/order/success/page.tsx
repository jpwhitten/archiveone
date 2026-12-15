import { Suspense } from 'react'
import OrderSuccessClient from './client'

export const metadata = { title: 'Order confirmed', robots: { index: false } }

export default function OrderSuccessPage() {
  return (
    <Suspense>
      <OrderSuccessClient />
    </Suspense>
  )
}
