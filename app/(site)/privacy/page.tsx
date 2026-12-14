import PolicyPage, { ContactLink, PolicySection } from '@/components/layout/PolicyPage'

export const metadata = {
  title: 'Privacy',
  description: 'What personal information Archive Nº1 collects, why, and who it is shared with.',
}

export default function PrivacyPage() {
  return (
    <PolicyPage
      title="Privacy"
      intro={
        <>
          <p>
            This page explains what personal information Archive Nº1 collects when you use this
            site, what we do with it and who we share it with. We collect only what we need to take
            your order and get a print to you. We do not sell your information, and we only email
            you about new work if you ask us to.
          </p>
          <p>
            Archive Nº1 is responsible for the information described here. Contact us about any of
            it at <ContactLink />.
          </p>
        </>
      }
    >
      <PolicySection title="What we collect">
        <ul>
          <li>
            <strong className="font-medium">When you order:</strong> your name, email address and
            delivery address, and what you bought.
          </li>
          <li>
            <strong className="font-medium">When you pay:</strong> payment is taken by Stripe. Your
            card details go straight to Stripe and never reach us.
          </li>
          <li>
            <strong className="font-medium">When you sign up for emails:</strong> your email
            address.
          </li>
          <li>
            <strong className="font-medium">When you email us:</strong> whatever you choose to
            send.
          </li>
          <li>
            <strong className="font-medium">When you browse:</strong> anonymous visit statistics,
            such as which pages are viewed and roughly where visitors are. These do not identify
            you.
          </li>
        </ul>
      </PolicySection>

      <PolicySection title="Why we use it">
        <ul>
          <li>To make and deliver your order, and to email you about it.</li>
          <li>To answer your questions and sort out problems with an order.</li>
          <li>To email you about new prints, if you signed up for that.</li>
          <li>To keep the accounting and tax records the law requires.</li>
          <li>To understand how the site is used so we can improve it.</li>
        </ul>
        <p>
          Our legal bases are our contract with you (your order), our legal obligations (tax
          records), your consent (the email list) and our legitimate interest in running and
          improving the shop.
        </p>
      </PolicySection>

      <PolicySection title="Who we share it with">
        <p>Only the companies that help us run the shop, and only what each one needs:</p>
        <ul>
          <li>Stripe, to take your payment.</li>
          <li>
            Our print partners, Prodigi and Artelo, who receive your name, delivery address and
            email address so they and their couriers can make and deliver your print.
          </li>
          <li>Resend, to send your order emails and, if you signed up, our emails about new work.</li>
          <li>Sanity, where our order records are stored.</li>
          <li>Vercel, which hosts this site and provides its visit statistics.</li>
        </ul>
        <p>
          Some of these companies store information outside the country you live in, including in
          the United States. Where they do, they rely on recognised legal safeguards for
          international transfers.
        </p>
      </PolicySection>

      <PolicySection title="Emails about new work">
        <p>
          If you sign up using the form at the foot of the site, we add your email address to our
          mailing list and send you an occasional email when new prints are added. Buying a print
          does not add you to the list.
        </p>
        <p>
          You can leave at any time with the unsubscribe link in any of those emails, or by
          emailing <ContactLink />. We keep your address on the list until you do.
        </p>
      </PolicySection>

      <PolicySection title="Cookies and your browser">
        <p>
          This site does not set advertising or tracking cookies, and our visit statistics do not
          use cookies at all.
        </p>
        <p>
          Your basket and wishlist are saved in your own browser so they are still there when you
          come back. They stay on your device, and clearing your browser data removes them. When
          you check out you are passed to Stripe, which uses its own cookies to process the payment
          securely and prevent fraud.
        </p>
      </PolicySection>

      <PolicySection title="How long we keep it">
        <p>
          We keep order records for as long as we need them for accounting, tax and legal purposes,
          and emails for as long as they are useful for helping you.
        </p>
      </PolicySection>

      <PolicySection title="Your rights">
        <p>
          You can ask us for a copy of the information we hold about you, ask us to correct or
          delete it, or object to how we use it. Email <ContactLink /> and we will reply within one
          month.
        </p>
        <p>
          If you are unhappy with how we have handled your information you can complain to your
          data protection regulator. In the UK that is the Information Commissioner’s Office.
        </p>
      </PolicySection>
    </PolicyPage>
  )
}
