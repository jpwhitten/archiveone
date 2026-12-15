import PolicyPage, { ContactLink, PolicySection } from '@/components/layout/PolicyPage'
import { SHIPPING_COUNTRY_NAMES } from '@/lib/shipping-countries'

export const metadata = {
  title: 'Delivery',
  description: 'Where Archive Nº1 delivers, what it costs and how long a made-to-order print takes.',
}

export default function DeliveryPage() {
  return (
    <PolicyPage
      title="Delivery"
      intro={
        <p>
          Every print is made to order. Nothing sits in a warehouse: your print is produced after
          you buy it, by a specialist fine-art lab as close to you as we can manage, then sent
          straight to your door.
        </p>
      }
    >
      <PolicySection title="Cost">
        <p>
          Delivery is free on every order. The price you see on the print is the price you pay at
          checkout.
        </p>
      </PolicySection>

      <PolicySection title="Where we deliver">
        <p>We currently deliver to {SHIPPING_COUNTRY_NAMES.length} countries:</p>
        <p className="font-mono text-xs leading-loose text-ink/60">
          {SHIPPING_COUNTRY_NAMES.join(' · ')}
        </p>
        <p>
          Somewhere else? Email <ContactLink /> and we will tell you whether we can get a print to
          you.
        </p>
      </PolicySection>

      <PolicySection title="How long it takes">
        <p>
          Printing usually takes 3–5 working days. Delivery then depends on where you are, and most
          orders arrive within 5–10 working days of being placed. Framed prints, and addresses a
          long way from the nearest lab, can take a little longer.
        </p>
        <p>
          These are estimates rather than guarantees. If your order is for a particular date, tell
          us before you buy and we will say honestly whether it is likely to make it.
        </p>
      </PolicySection>

      <PolicySection title="How it arrives">
        <p>
          Unframed prints are packed flat or rolled in a rigid tube, depending on size. Framed
          prints arrive ready to hang in protective packaging.
        </p>
        <p>
          Metal frames are made in the US, so they can only be delivered to the US, Canada and
          Mexico. Checkout will only offer those countries for an order that includes one.
        </p>
        <p>
          If you order more than one print they may be made at different labs and arrive
          separately.
        </p>
      </PolicySection>

      <PolicySection title="Customs and import charges">
        <p>
          We print in the UK, Europe, North America and Australia so that most orders never cross a
          customs border. Where one does, your country may charge import duty or tax on delivery.
          Those charges are set by your customs authority, are not included in our prices and are
          yours to pay.
        </p>
      </PolicySection>

      <PolicySection title="Tracking your order">
        <p>
          When your print leaves the lab we email you the courier and tracking number. Prints in
          the same order can ship separately, in which case you get an email for each parcel.
        </p>
        <p>
          Not heard from us, or has a parcel not arrived within 15 working days? Email{' '}
          <ContactLink /> with the order reference from your confirmation email and we will check
          on it and put it right.
        </p>
      </PolicySection>
    </PolicyPage>
  )
}
