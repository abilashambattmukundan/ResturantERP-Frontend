declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

export type RazorpaySubscriptionCheckoutResponse = {
  razorpay_payment_id: string;
  razorpay_subscription_id: string;
  razorpay_signature: string;
};

async function ensureRazorpayCheckoutLoaded(): Promise<void> {
  if (window.Razorpay) return;

  await new Promise<void>((resolve, reject) => {
    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[data-razorpay-checkout="true"]',
    );
    if (existingScript) {
      existingScript.addEventListener('load', () => resolve(), { once: true });
      existingScript.addEventListener(
        'error',
        () => reject(new Error('Razorpay checkout could not be loaded.')),
        { once: true },
      );
      return;
    }

    const script = document.createElement('script');
    script.dataset.razorpayCheckout = 'true';
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Razorpay checkout could not be loaded.'));
    document.head.appendChild(script);
  });

  if (!window.Razorpay) throw new Error('Razorpay checkout is unavailable.');
}

export async function openRazorpayCheckout(input: {
  key: string;
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  customerName?: string;
  customerPhone?: string;
  onSuccess: () => void;
}): Promise<void> {
  await ensureRazorpayCheckoutLoaded();

  const checkout = new window.Razorpay!({
    key: input.key,
    amount: Math.round(input.amount * 100),
    currency: input.currency,
    name: input.name,
    description: input.description,
    order_id: input.orderId,
    prefill: {
      name: input.customerName ?? '',
      contact: input.customerPhone ?? '',
    },
    handler: input.onSuccess,
    theme: { color: '#7b67e8' },
  });

  checkout.open();
}

export async function openRazorpaySubscriptionCheckout(input: {
  key: string;
  subscriptionId: string;
  name: string;
  description: string;
  customerName?: string;
  customerPhone?: string;
  onSuccess: (response: RazorpaySubscriptionCheckoutResponse) => void;
  onDismiss?: () => void;
}): Promise<void> {
  if (!input.key.trim() || !/^sub_[A-Za-z0-9]+$/.test(input.subscriptionId)) {
    throw new Error('The recurring checkout public key or subscription reference is invalid.');
  }

  await ensureRazorpayCheckoutLoaded();

  const checkout = new window.Razorpay!({
    key: input.key,
    subscription_id: input.subscriptionId,
    name: input.name,
    description: input.description,
    prefill: {
      name: input.customerName ?? '',
      contact: input.customerPhone ?? '',
    },
    handler: input.onSuccess,
    modal: input.onDismiss ? { ondismiss: input.onDismiss } : undefined,
    theme: { color: '#7b67e8' },
  });

  checkout.open();
}
