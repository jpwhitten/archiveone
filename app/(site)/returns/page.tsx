import Link from 'next/link'
import PolicyPage, { ContactLink, PolicySection } from '@/components/layout/PolicyPage'

export const metadata = {
  title: 'Returns',
  description: 'What to do if an Archive Nº1 print arrives damaged, faulty or not as ordered.',
}

export default function ReturnsPage() {
  return (
    <PolicyPage
      title="Returns"
      intro={
        <p>
          We want you to be glad you bought the print. If something is wrong with it, we will put
          it right at our cost.
        </p>
      }
    >
      <PolicySection title="Damaged, faulty or wrong">
        <p>
          If your print arrives damaged, has a printing or framing fault, or is not what you
          ordered, email <ContactLink /> within 30 days of delivery with:
        </p>
        <ul>
          <li>your order reference</li>
          <li>a photo of the problem</li>
          <li>a photo of the packaging, if it was damaged in transit</li>
        </ul>
        <p>
          We will send a replacement free of charge or, if you prefer, refund you in full. You will
          not usually need to send the original back.
        </p>
      </PolicySection>

      <PolicySection title="Changing or cancelling an order">
        <p>
          Prints go into production quickly. If you need to change an address, a size or a frame,
          or cancel altogether, email us as soon as you can. If the print has not been started we
          will change or cancel the order and refund anything you are owed.
        </p>
      </PolicySection>

      <PolicySection title="Changed your mind">
        <p>
          Each print is made specially for your order, so we do not hold stock that a returned
          print can go back into. If a print is not right for you, email us and we will do our best
          to find a fair answer.
        </p>
      </PolicySection>

      <PolicySection title="Refunds">
        <p>
          Refunds go back to the card or payment method you paid with. They usually show within
          5–10 working days, depending on your bank.
        </p>
      </PolicySection>

      <PolicySection title="Your legal rights">
        <p>
          Nothing on this page limits the rights the law gives you as a consumer. See also our{' '}
          <Link href="/terms">terms of sale</Link>.
        </p>
      </PolicySection>
    </PolicyPage>
  )
}
