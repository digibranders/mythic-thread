import { whatsappUrl } from './contact';
import { PolicyLayout } from './policy-layout';

const CANCEL_MESSAGE = 'Hi Mythic Thread, I would like to cancel my order. My order number is ';
const START_RETURN_MESSAGE = 'Hi Mythic Thread, I would like to start a return or exchange. My order number is ';

/** The shop's return, exchange and refund policy. Its own page, linked from the shop footer and the sketchbook footer. */
export function Returns() {
  return (
    <PolicyLayout
      title="Refund and Cancellation Policy"
      lead={
        <>
          At Mythic Thread, every piece is crafted and printed with care. If your order isn’t quite right, please review our cancellation, return and exchange guidelines below.
        </>
      }
    >

      <section>
        <h2>1. 7-Day Return &amp; Claim Window</h2>
        <ul>
          <li>Returns are accepted only with our approval, and only for a size change or damage to the print or the material.</li>
          <li>
            All requests for size exchanges, damaged items, or printing defects must be submitted within 7 calendar days of the delivery date recorded on your tracking
            information.
          </li>
          <li>Any requests received after 7 days from delivery will not be eligible for exchange, replacement, or refund.</li>
        </ul>
      </section>

      <section>
        <h2>2. Proof of Purchase</h2>
        <ul>
          <li>
            To process any exchange, replacement, or refund, you must include your original purchase receipt or order confirmation along with the returned item.
          </li>
        </ul>
      </section>

      <section>
        <h2>3. Size Exchanges &amp; Item Condition</h2>
        <ul>
          <li>Size exchanges are allowed, subject to stock availability.</li>
          <li>
            To qualify for a size exchange, the item must be unworn, unwashed, unstained, odor-free, and in its original packaging with all tags attached accompanied
            by the purchase receipt.
          </li>
          <li>Items showing signs of wear, washing, alteration, or customer damage will be declined and returned to the sender.</li>
        </ul>
      </section>

      <section>
        <h2>4. Printing Defects &amp; Damaged Items</h2>
        <ul>
          <li>
            Any printing defect, misprint, or physical damage present upon arrival qualifies for a free replacement, provided it is reported within the 7-day window.
          </li>
          <li>
            Before shipping the item back, please send us clear photos and a video showing the damage and the outer packaging so we can approve your replacement
            right away. Damage claims without proper photos and video will not be accepted. The item must be returned with the purchase receipt per our return instructions.
          </li>
        </ul>
      </section>

      <section>
        <h2>5. Mockup vs. Actual Colour Variation</h2>
        <ul>
          <li>
            Digital mockups and product previews may look slightly different depending on screen calibration, device brightness, lighting, and fabric weave. Actual
            colours on the finished product may vary slightly from online mockups, and minor tonal differences do not qualify as defects.
          </li>
        </ul>
      </section>

      <section>
        <h2>6. Return Shipping Costs</h2>
        <ul>
          <li>
            Customers may return goods only after receiving prior approval, and all return shipping costs are borne by the customer. They can choose their own courier
            partner.
          </li>
        </ul>
      </section>

      <section>
        <h2>7. Non-Returnable / Final Sale Items</h2>
        <ul>
          <li>
            Custom or personalized items made specifically to your specifications, as well as items marked Final Sale / Clearance, are not eligible for size exchanges
            unless they arrive damaged or misprinted.
          </li>
        </ul>
      </section>

      <section>
        <h2>8. Incorrect Address &amp; Unclaimed Parcels</h2>
        <ul>
          <li>
            Please double-check your shipping details at checkout. If a package is returned to us due to an incomplete/incorrect address provided at checkout or repeated
            failed delivery attempts, re-shipping fees will apply to send the order out again.
          </li>
        </ul>
      </section>

      <section>
        <h2>9. Processing &amp; Replacement Timelines</h2>
        <ul>
          <li>
            Once your returned item is received and inspected (typically within 2 to 4 business days), we will dispatch your replacement or size exchange and share your
            new tracking details.
          </li>
          <li>
            If a requested replacement size is out of stock, we will offer either store credit or a full refund to your original payment method, processed within 5 to 7
            business days after inspection.
          </li>
        </ul>
      </section>

      <section>
        <h2>10. How to Start a Return or Exchange</h2>
        <ol>
          <li>
            <a href={whatsappUrl(START_RETURN_MESSAGE)} target="_blank" rel="noopener noreferrer">
              Message us on WhatsApp
            </a>{' '}
            within 7 days of delivery with your order number and purchase receipt.
          </li>
          <li>State whether you need a size exchange (include your desired size) or a damage replacement (attach clear photos and a video of the damage).</li>
          <li>Wait for our team to confirm approval and send your return shipping instructions before dispatching the parcel.</li>
        </ol>
      </section>

      <section>
        <h2>11. Cancelling an Order</h2>
        <ul>
          <li>You can cancel an order within 1 hour of placing it, for a full refund to your original payment method.</li>
          <li>
            After 1 hour the order goes into production, and it cannot be cancelled or refunded. Damaged or misprinted pieces are still covered, as set out above.
          </li>
          <li>
            To cancel,{' '}
            <a href={whatsappUrl(CANCEL_MESSAGE)} target="_blank" rel="noopener noreferrer">
              message us on WhatsApp
            </a>{' '}
            with your order number.
          </li>
          <li>Refunds for cancelled orders are made as soon as the bank clears the payment, within 72 hours.</li>
        </ul>
      </section>
    </PolicyLayout>
  );
}

