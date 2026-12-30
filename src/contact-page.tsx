import { Fragment } from 'react';
import { BUSINESS_ADDRESS, CONTACT_EMAIL, WHATSAPP_DISPLAY, whatsappUrl } from './contact';
import { PolicyLayout } from './policy-layout';

const HELLO_MESSAGE = 'Hi Mythic Thread, I have a question.';

/** How to reach the shop. Its own page, linked from the menu and both footers. */
export function Contact() {
  return (
    <PolicyLayout
      title="Contact Us"
      lead={<>Questions about an order, a size or a piece? Write to us and include your order number if you have one.</>}
    >
      <section>
        <h2>WhatsApp</h2>
        <p>
          <a href={whatsappUrl(HELLO_MESSAGE)} target="_blank" rel="noopener noreferrer">
            Message us on {WHATSAPP_DISPLAY}
          </a>
        </p>
      </section>

      <section>
        <h2>Email</h2>
        <p>
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
        </p>
      </section>

      <section>
        <h2>Address</h2>
        <p>
          {BUSINESS_ADDRESS.map((line) => (
            <Fragment key={line}>
              {line}
              <br />
            </Fragment>
          ))}
        </p>
      </section>

      <section>
        <h2>Social</h2>
        <p>
          <a href="https://www.instagram.com/mythicthreadshop" target="_blank" rel="noopener noreferrer">
            Instagram
          </a>{' '}
          and{' '}
          <a href="https://www.facebook.com/share/1EtgSa2Gnd/" target="_blank" rel="noopener noreferrer">
            Facebook
          </a>
        </p>
      </section>

      <section>
        <h2>Returns and Cancellations</h2>
        <p>
          See our <a href="/returns">refund and cancellation policy</a>.
        </p>
      </section>
    </PolicyLayout>
  );
}
