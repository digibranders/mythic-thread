/** The delivery details a shopper gives, checked on the server before an order is placed. */
export interface Customer {
  readonly name: string;
  readonly email: string;
  readonly phone: string;
  readonly address: string;
  readonly city: string;
  readonly state: string;
  readonly postcode: string;
  readonly country: string;
}

/** Returns the cleaned customer, or a message saying which detail needs fixing. */
export function parseCustomer(value: unknown): Customer | string {
  const raw = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const text = (key: string): string => (typeof raw[key] === 'string' ? (raw[key] as string).trim() : '');
  const customer: Customer = {
    name: text('name'),
    email: text('email'),
    phone: text('phone').replace(/[\s()-]/g, ''),
    address: text('address'),
    city: text('city'),
    state: text('state'),
    postcode: text('postcode'),
    country: text('country').toUpperCase(),
  };
  if (customer.name.length < 3 || customer.name.length > 100) return 'Please enter your full name.';
  if (customer.email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customer.email)) return 'Please enter a valid email address.';
  if (!/^[A-Z]{2}$/.test(customer.country)) return 'Please choose a country.';
  const phoneOk = customer.country === 'IN' ? /^(\+91)?[6-9]\d{9}$/.test(customer.phone) : /^\+\d{8,15}$/.test(customer.phone);
  if (!phoneOk) {
    return customer.country === 'IN'
      ? 'Please enter a 10 digit Indian mobile phone number.'
      : 'Please enter your phone number with its country code, starting with +.';
  }
  if (customer.address.length < 5 || customer.address.length > 200) return 'Please enter your street address.';
  if (customer.city.length < 2 || customer.city.length > 80) return 'Please enter your city.';
  if (customer.state.length < 2 || customer.state.length > 80) return 'Please enter your state or region.';
  if (!/^[A-Za-z0-9 -]{3,12}$/.test(customer.postcode)) return 'Please enter a valid postcode.';
  return customer;
}
