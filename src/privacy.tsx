import { whatsappUrl } from './contact';
import { PolicyLayout } from './policy-layout';

const PRIVACY_MESSAGE = 'Hi Mythic Thread, I have a question about my personal information.';

/** How Mythic Thread handles personal information. Linked from the footer of every page. */
export function Privacy() {
  return (
    <PolicyLayout
      title="Privacy Policy"
      lead={
        <>
          This policy explains what personal information Mythic Thread collects when you browse this site or place an order, why we collect it, and what choices you
have. Last updated 29 December 2026.
        </>
      }
    >

      <section>
        <h2>1. Who we are</h2>
        <p>
          Mythic Thread sells tees and hoodies printed from the hand-drawn sketches of Sanchita Bhattacharya. For any question about this policy, message us
          on{' '}
          <a href={whatsappUrl(PRIVACY_MESSAGE)} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
          .
        </p>
      </section>

      <section>
        <h2>2. What we collect</h2>
        <ul>
          <li>
            <strong>Delivery details</strong> entered at checkout: name, email address, phone number, delivery address, city, state, postcode and country.
          </li>
          <li>
            <strong>Email address for the welcome discount</strong>, if you sign up for it. We keep it to apply the discount and may write to you about new pieces.
            Ask us and we will remove it.
          </li>
          <li>
            <strong>Order details</strong>: the pieces, sizes, colours and quantities you choose, the amount paid and the status of the order.
          </li>
          <li>
            <strong>Messages</strong> you send us on WhatsApp, Instagram or Facebook, including order numbers and photos of a defect if you send them for a return.
          </li>
          <li>
            <strong>Details saved on your device</strong>: if you tick “Save my details for next time”, your delivery details are kept in your browser only. Your cart is
            also kept in your browser so it is still there when you come back.
          </li>
        </ul>
        <p>
          We do not collect card or bank details. Payments are taken by our payment provider, Cashfree Payments, on its own secure page. We receive confirmation that a
          payment has gone through, not your card number.
        </p>
      </section>

      <section>
        <h2>3. How we use it</h2>
        <ul>
          <li>To take, confirm and deliver your order.</li>
          <li>To apply the welcome discount and tell you about new pieces, if you signed up.</li>
          <li>To contact you about your order, a delivery, or a return or exchange.</li>
          <li>To fill in your details again at checkout when you have chosen to save them.</li>
          <li>To keep the records we need for accounts, tax and legal obligations.</li>
        </ul>
        <p>We do not sell your personal information.</p>
      </section>

      <section>
        <h2>4. Who we share it with</h2>
        <ul>
          <li>
            <strong>Cashfree Payments</strong>, which processes your payment. It receives the details needed to take the payment.
          </li>
          <li>
            <strong>Delivery partners</strong>, including Shiprocket and courier companies, who receive your name, address, phone number, email address and order
            details so they can deliver your order. For orders outside India, these details are also used for customs declarations.
          </li>
          <li>
            <strong>Email services</strong>, which carry your order receipt to you and the order notice to us.
          </li>
          <li>
            <strong>Hosting and database providers</strong> that run this site and store order records.
          </li>
          <li>
            <strong>Google Fonts and Fontshare</strong>, which load the typefaces used on the site. When a font loads, your IP address is sent to them.
          </li>
        </ul>
        <p>
          These providers may process information outside your country. When you click a link to WhatsApp, Instagram or Facebook, that service handles what you send
          there under its own policy.
        </p>
      </section>

      <section>
        <h2>5. How long we keep it</h2>
        <p>
          We keep order records for as long as they are needed to deliver orders, handle returns and meet our tax and accounting obligations. Details saved on your
          device stay there until you remove them.
        </p>
      </section>

      <section>
        <h2>6. Your choices</h2>
        <ul>
          <li>
            <strong>Remove saved details</strong> at any time with “Forget my details” in the checkout. This clears them from your browser.
          </li>
          <li>
            <strong>Ask for a copy, a correction or deletion</strong> of the information we hold about you by messaging us on WhatsApp. Deletion is subject to the
            records we must keep for tax and accounting.
          </li>
        </ul>
      </section>

      <section>
        <h2>7. Cookies and tracking</h2>
        <p>
          This site does not use advertising or analytics trackers. It stores your cart and any saved details in your browser’s local storage. Our payment provider
          may set its own cookies on its payment page.
        </p>
      </section>

      <section>
        <h2>8. Children</h2>
        <p>
          Some of our pieces are made for children, but they are bought by an adult. We do not knowingly collect personal information from children under 13.
        </p>
      </section>

      <section>
        <h2>9. Security</h2>
        <p>
          The site is served over HTTPS, and payments are handled by Cashfree Payments. No method of sending or storing information is completely secure, so please
          tell us straight away if you think your details have been misused.
        </p>
      </section>

      <section>
        <h2>10. Changes to this policy</h2>
        <p>
          We may update this policy. The date at the top shows when it last changed. Continuing to use the site after a change means you accept the updated policy.
        </p>
      </section>
    </PolicyLayout>
  );
}

