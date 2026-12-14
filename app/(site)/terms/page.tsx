import Link from 'next/link'
import PolicyPage, { ContactLink, PolicySection } from '@/components/layout/PolicyPage'

export const metadata = {
  title: 'Terms',
  description: 'The terms that apply when you buy a print from Archive Nº1.',
}

export default function TermsPage() {
  return (
    <PolicyPage
      title="Terms of sale"
      intro={
        <p>
          These terms apply when you buy a print from Archive Nº1 through this site. They are
          written to be read. If anything is unclear, ask us at <ContactLink /> before you order.
        </p>
      }
    >
      <PolicySection title="Your order">
        <p>
          When you complete checkout you are offering to buy the prints in your basket. We accept
          when we email you an order confirmation, and that is when the contract between us is
          made.
        </p>
        <p>
          Occasionally we cannot fulfil an order, for example if a limited edition sells out while
          you are checking out or a price was shown wrongly by mistake. If that happens we will
          tell you and refund you in full.
        </p>
      </PolicySection>

      <PolicySection title="Prices and payment">
        <p>
          Prices are shown on each print and confirmed at checkout before you pay. Delivery is
          included. Payment is taken in full when you order, by our payment provider, Stripe.
        </p>
        <p>
          Import duty or tax charged by your country on delivery is not included. See{' '}
          <Link href="/delivery">delivery</Link>.
        </p>
      </PolicySection>

      <PolicySection title="The prints">
        <p>
          Every print is made to order by a specialist fine-art lab. We take care that the images on
          this site represent the prints accurately, but screens differ, so colour and brightness
          can vary slightly between what you see and the print in your hands. Sizes are nominal
          and can vary by a few millimetres. Frame previews are illustrations, not photographs of
          your frame.
        </p>
        <p>
          Limited editions are sold in the edition size shown on the print’s page and are not
          reprinted once the edition has sold out.
        </p>
      </PolicySection>

      <PolicySection title="Delivery and returns">
        <p>
          Our <Link href="/delivery">delivery</Link> and <Link href="/returns">returns</Link> pages
          form part of these terms. Delivery times are estimates. The print becomes yours, and your
          responsibility, when it is delivered to the address you gave us.
        </p>
      </PolicySection>

      <PolicySection title="Copyright">
        <p>
          Buying a print gives you the physical print to keep and enjoy. Copyright in the
          photograph stays with the photographer. You may not copy, scan, reproduce or sell copies
          of it, or use it commercially, without written permission.
        </p>
        <p>
          The photographs and text on this site are also protected by copyright and may not be
          reused without permission.
        </p>
      </PolicySection>

      <PolicySection title="If something goes wrong">
        <p>
          If a print is damaged, faulty or not as described, we will replace or refund it as set
          out on our <Link href="/returns">returns</Link> page. We are not responsible for delays
          or failures caused by events outside our reasonable control.
        </p>
        <p>
          Nothing in these terms limits the rights the law gives you as a consumer, or any
          liability that cannot legally be limited.
        </p>
      </PolicySection>

      <PolicySection title="Changes">
        <p>
          We may update these terms from time to time. The terms that apply to your order are the
          ones shown here on the day you place it.
        </p>
      </PolicySection>
    </PolicyPage>
  )
}
