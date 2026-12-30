import { whatsappUrl } from './contact';
import { PolicyLayout } from './policy-layout';

const TERMS_MESSAGE = 'Hi Mythic Thread, I have a question about your terms and conditions.';

/** The terms that apply to using the site and buying from Mythic Thread. Linked from the footer of every page. */
export function Terms() {
  return (
    <PolicyLayout
      title="Terms and Conditions"
      lead={
        <>
          These terms apply to your use of this site and to every order you place through it. Please read them before you buy. Last updated 29 December 2026.
        </>
      }
    >

      <section>
        <h2>1. About us</h2>
        <p>
          Mythic Thread is the shop of Sanchita Bhattacharya. By using this site or placing an order, you agree to these terms. For any question, message
          us on{' '}
          <a href={whatsappUrl(TERMS_MESSAGE)} target="_blank" rel="noopener noreferrer">
            WhatsApp
          </a>
          .
        </p>
      </section>

      <section>
        <h2>2. The products</h2>
        <ul>
          <li>Our tees and hoodies are printed from hand-drawn sketches. Each sketch is a one-of-a-kind drawing, so no two prints are exactly alike.</li>
          <li>
            The previews on this site are digital mockups shown on photographs. Colour, print size and fabric may look slightly different on the finished piece, as
            set out in the returns policy.
          </li>
          <li>Measurements in the size guide are of the garment, not of your body.</li>
        </ul>
      </section>

      <section>
        <h2>3. Prices and currency</h2>
        <ul>
          <li>Prices are shown in Indian rupees (INR) for orders to India and in US dollars (USD) for all other countries, and are confirmed at checkout.</li>
          <li>The total you see at checkout is the total you pay. We work out every price on our server, so prices shown in your browser are never used to charge you.</li>
        </ul>
      </section>

      <section>
        <h2>4. Placing an order</h2>
        <ul>
          <li>Adding a piece to your cart and filling in checkout does not create a binding order.</li>
          <li>Your order is confirmed when your payment goes through. We will then send you your order details.</li>
          <li>
            We may decline or cancel an order, for example if a piece is unavailable or we cannot deliver to the address given. If that happens, we will refund any
            amount you have paid in full.
          </li>
        </ul>
      </section>

      <section>
        <h2>5. Payment</h2>
        <p>
          Payments are taken by Cashfree Payments on its own secure page. By paying, you confirm that you are allowed to use the payment method you have chosen and
          that the details you give are correct.
        </p>
      </section>

      <section>
        <h2>6. Delivery</h2>
        <ul>
          <li>Delivery within India is free. We deliver to the address you enter at checkout, so please check it carefully before you pay.</li>
          <li>We also deliver to the countries listed at checkout. A shipping charge for orders outside India is shown before you pay.</li>
          <li>
            Customs duties, import taxes and clearance fees charged by the destination country are not included in our prices or shipping charge. You pay them.
          </li>
          <li>We will tell you the expected delivery time when we confirm your order.</li>
          <li>Parcels returned to us because of an incorrect or incomplete address are dealt with under section 8 of the returns policy.</li>
        </ul>
      </section>

      <section>
        <h2>7. Returns, exchanges and refunds</h2>
        <p>
          Size exchanges, replacements and refunds are governed by our{' '}
          <a href="/returns">Refund and Cancellation Policy</a>, which forms part of these terms.
        </p>
      </section>

      <section>
        <h2>8. Our work and your use of it</h2>
        <ul>
          <li>
            All sketches, designs, text, photographs and other content on this site belong to Sanchita Bhattacharya. Please do not copy, reproduce or reuse them without
            written permission.
          </li>
          <li>When you buy a piece, you may wear it and keep it. You may not use our designs to make or sell other products.</li>
          <li>Please do not misuse the site, try to disrupt it, or use it in any way that breaks the law.</li>
        </ul>
      </section>

      <section>
        <h2>9. Links to other sites</h2>
        <p>This site links to Instagram, Facebook, WhatsApp and other services. We are not responsible for what those services do or how they handle your information.</p>
      </section>

      <section>
        <h2>10. Limits of our responsibility</h2>
        <p>
          To the extent the law allows, we are not liable for indirect loss or for anything outside our reasonable control. Nothing in these terms limits any right
          you have under consumer protection law where you live.
        </p>
      </section>

      <section>
        <h2>11. Changes to these terms</h2>
        <p>
          We may update these terms. The date at the top shows when they last changed. Changes apply to orders placed after the update, and continuing to use the site
          means you accept the updated terms.
        </p>
      </section>

    </PolicyLayout>
  );
}

