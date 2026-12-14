import { useMemo, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, UtensilsCrossed } from 'lucide-react';
import { apiErrorMessage } from '../../../lib/api';
import { useGuestOrderStatus, usePublicMenu } from '../hooks/use-public-ordering';
import {
  createGuestAccessToken,
  guestOrderingService,
  type GuestOrderInput,
  type OperationalMenu,
} from '../services/guest-ordering-api';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

type CartLine = {
  productId: string;
  productName: string;
  variantId: string | null;
  variantName: string | null;
  quantity: number;
  modifierOptionIds: string[];
  unitAmount: number;
};

type PublicOrder = {
  id: string;
  orderNumber: string;
  status: string;
  grandTotal: number;
  currencyCode: string;
};

type PaymentMethod = 'Card' | 'Upi';

type PaymentStartInput = {
  method: PaymentMethod;
  idempotencyKey: string;
};

type PaymentStartResponse = {
  gatewayOrderId?: string;
  gatewayKeyId?: string;
  amount?: number;
  currencyCode?: string;
};

const branchFromConfig = () =>
  import.meta.env.VITE_PUBLIC_BRANCH_ID ||
  new URLSearchParams(window.location.search).get('branchId') ||
  '';

async function ensureRazorpay(): Promise<void> {
  if (window.Razorpay) return;

  await new Promise<void>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Razorpay checkout could not be loaded.'));
    document.head.appendChild(script);
  });
}

function readSavedOrder(): PublicOrder | null {
  try {
    const saved = sessionStorage.getItem('restaurant_guest_order');
    return saved ? (JSON.parse(saved) as PublicOrder) : null;
  } catch {
    return null;
  }
}

function selectedModifierTotal(
  product: OperationalMenu['products'][number],
  selectedIds: string[],
): number {
  return product.modifierGroups
    .flatMap(group => group.options)
    .filter(option => selectedIds.includes(option.id))
    .reduce((sum, option) => sum + option.priceDelta, 0);
}

export function OnlineOrderingPage() {
  const branchId = branchFromConfig();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [cart, setCart] = useState<CartLine[]>([]);
  const [modifiers, setModifiers] = useState<Record<string, string[]>>({});
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [order, setOrder] = useState<PublicOrder | null>(readSavedOrder);
  const [guestToken, setGuestToken] = useState(
    () => sessionStorage.getItem('restaurant_guest_order_token') ?? '',
  );
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());
  const [pendingGuestToken, setPendingGuestToken] = useState(createGuestAccessToken);
  const [paymentIdempotencyKey, setPaymentIdempotencyKey] = useState(() => crypto.randomUUID());
  const [message, setMessage] = useState('');

  const menu = usePublicMenu(branchId);
  const data = menu.data as OperationalMenu | undefined;
  const products = data?.products ?? [];
  const status = useGuestOrderStatus(branchId, order?.id, guestToken);
  const latestPayment = status.data?.payments[status.data.payments.length - 1];

  const total = useMemo(
    () => cart.reduce((sum, line) => sum + line.unitAmount * line.quantity, 0),
    [cart],
  );

  const addToCart = (product: OperationalMenu['products'][number]) => {
    const variantId = selectedVariants[product.id] ?? product.variants[0]?.id ?? null;
    const variant = product.variants.find(item => item.id === variantId);
    const selected = modifiers[product.id] ??
      product.modifierGroups.flatMap(group =>
        group.options.filter(option => option.isDefault).map(option => option.id),
      );

    for (const group of product.modifierGroups) {
      const selectedCount = selected.filter(id =>
        group.options.some(option => option.id === id),
      ).length;
      if (selectedCount < group.minimumSelections || selectedCount > group.maximumSelections) {
        setMessage(`Please choose the required options for ${group.name}.`);
        return;
      }
    }

    const baseAmount = variant?.price.amount ?? product.price?.amount;
    if (baseAmount === undefined) {
      setMessage('This item is currently unavailable.');
      return;
    }

    const modifierAmount = selectedModifierTotal(product, selected);
    setCart(current => [
      ...current,
      {
        productId: product.id,
        productName: product.name,
        variantId: variant?.id ?? null,
        variantName: variant?.name ?? null,
        quantity: 1,
        modifierOptionIds: selected,
        unitAmount: baseAmount + modifierAmount,
      },
    ]);
    setMessage('');
  };

  const place = useMutation({
    mutationFn: async () => {
      const token = pendingGuestToken;
      const payload: GuestOrderInput = {
        idempotencyKey,
        guestAccessToken: token,
        channel: 'Online',
        customerName: name.trim() || null,
        customerPhone: phone.trim() || null,
        items: cart.map(line => ({
          productId: line.productId,
          variantId: line.variantId,
          quantity: line.quantity,
          modifierOptionIds: line.modifierOptionIds,
        })),
      };
      const result = await guestOrderingService.create(branchId, payload) as PublicOrder;
      return { result, token };
    },
    onSuccess: ({ result, token }) => {
      setOrder(result);
      setGuestToken(token);
      sessionStorage.setItem('restaurant_guest_order_id', result.id);
      sessionStorage.setItem('restaurant_guest_order', JSON.stringify(result));
      sessionStorage.setItem('restaurant_guest_order_token', token);
      sessionStorage.setItem('restaurant_guest_branch_id', branchId);
      setCart([]);
      setIdempotencyKey(crypto.randomUUID());
      setPendingGuestToken(createGuestAccessToken());
      setMessage('Order placed. Keep this tab open to follow its status.');
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const pay = useMutation({
    mutationFn: async ({ method, idempotencyKey: key }: PaymentStartInput) => {
      const result = await guestOrderingService.startPayment(
        branchId,
        order!.id,
        guestToken,
        { method, idempotencyKey: key },
      ) as PaymentStartResponse;

      if (!result.gatewayOrderId || !result.gatewayKeyId) {
        throw new Error('Payment gateway order was not returned by the backend.');
      }

      await ensureRazorpay();
      return { result, method };
    },
    onSuccess: async ({ result, method }) => {
      await status.refetch();
      if (!window.Razorpay) {
        setMessage('Payment checkout is unavailable. Please try again.');
        return;
      }

      const checkout = new window.Razorpay({
        key: result.gatewayKeyId,
        amount: Math.round((result.amount ?? order?.grandTotal ?? 0) * 100),
        currency: result.currencyCode ?? order?.currencyCode ?? 'INR',
        name: data?.branch.name ?? 'Restaurant',
        description: `Order ${order?.orderNumber}`,
        order_id: result.gatewayOrderId,
        config: {
          display: {
            blocks: {
              selected: {
                name: method === 'Upi' ? 'Pay using UPI' : 'Pay using card',
                instruments: [{ method: method === 'Upi' ? 'upi' : 'card' }],
              },
            },
            sequence: ['block.selected'],
            preferences: { show_default_blocks: false },
          },
        },
        handler: () => {
          setMessage('Payment submitted. Waiting for verified payment confirmation.');
          void status.refetch();
        },
        prefill: { name, contact: phone },
        theme: { color: '#7b67e8' },
        modal: {
          ondismiss: () => {
            setMessage('Checkout closed. We are checking the payment status before allowing another attempt.');
            void status.refetch();
          },
        },
      });
      checkout.open();
    },
    onError: error => setMessage(apiErrorMessage(error)),
  });

  const startPayment = (method: PaymentMethod) => {
    if (latestPayment?.status === 'pending' || latestPayment?.status === 'captured') return;

    const nextKey = latestPayment?.status === 'failed'
      ? crypto.randomUUID()
      : paymentIdempotencyKey;
    setPaymentIdempotencyKey(nextKey);
    setMessage('');
    pay.mutate({ method, idempotencyKey: nextKey });
  };

  const updateQuantity = (index: number, delta: number) => {
    setCart(current => current
      .map((line, lineIndex) => lineIndex === index
        ? { ...line, quantity: line.quantity + delta }
        : line)
      .filter(line => line.quantity > 0));
  };

  if (!branchId) {
    return (
      <main className="storefront">
        <section className="storefront-empty">
          <div className="brand-mark">R</div>
          <h1>Choose your restaurant</h1>
          <p>This storefront needs a public branch ID. Configure VITE_PUBLIC_BRANCH_ID or open the branch-specific ordering link.</p>
        </section>
      </main>
    );
  }

  const paymentLocked = latestPayment?.status === 'pending' || latestPayment?.status === 'captured';

  return (
    <main className="storefront">
      <header className="storefront-header">
        <div className="store-brand">
          <div className="brand-mark">R</div>
          <div><b>{data?.branch.name ?? 'Restaurant'}</b><small>ORDER ONLINE</small></div>
        </div>
        <div className="store-header-tag"><UtensilsCrossed size={15} /> FRESHLY PREPARED</div>
      </header>

      <section className="store-hero">
        <div>
          <span>GOOD FOOD. GOOD MOMENTS.</span>
          <h1>Made fresh.<br /><em>Made for you.</em></h1>
          <p>Explore the menu, choose your favourites and place an order in a few simple steps.</p>
        </div>
        <div className="store-hero-art"><ShoppingBag size={52} /></div>
      </section>

      {menu.isError && <div className="store-alert">{apiErrorMessage(menu.error)}</div>}

      <div className="store-layout">
        <section>
          <div className="store-section-heading">
            <div><span>THE MENU</span><h2>Find your favourites</h2></div>
            <small>{products.length} available items</small>
          </div>

          {menu.isLoading ? (
            <div className="empty-state">Loading today's menu…</div>
          ) : products.length === 0 ? (
            <div className="empty-state">No online products are available at this branch right now.</div>
          ) : (
            <div className="store-products">
              {products.map(product => {
                const selectedVariantId = selectedVariants[product.id] ?? product.variants[0]?.id ?? '';
                const selectedVariant = product.variants.find(item => item.id === selectedVariantId);
                const baseAmount = selectedVariant?.price.amount ?? product.price?.amount ?? 0;
                const selected = modifiers[product.id] ??
                  product.modifierGroups.flatMap(group =>
                    group.options.filter(option => option.isDefault).map(option => option.id),
                  );

                return (
                  <article className="store-product" key={product.id}>
                    <div className="store-product-top">
                      <span>{product.category.name}</span><span>{product.fulfilmentType}</span>
                    </div>
                    <h3>{product.name}</h3>
                    <p>{product.description || 'Prepared with care.'}</p>

                    {product.variants.length > 0 && (
                      <label className="store-input">
                        Choose an option
                        <select
                          value={selectedVariantId}
                          onChange={event => setSelectedVariants(current => ({
                            ...current,
                            [product.id]: event.target.value,
                          }))}
                        >
                          {product.variants.map(variant => (
                            <option key={variant.id} value={variant.id}>
                              {variant.name} · {variant.price.currencyCode} {variant.price.amount.toFixed(2)}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}

                    {product.modifierGroups.map(group => {
                      const selectedInGroup = selected.filter(id =>
                        group.options.some(option => option.id === id),
                      ).length;

                      return (
                        <div className="store-modifiers" key={group.id}>
                          <b>{group.name} {group.isRequired ? '*' : ''}</b>
                          {group.options.map(option => {
                            const checked = selected.includes(option.id);
                            const limitReached = selectedInGroup >= group.maximumSelections;

                            return (
                              <label key={option.id}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  disabled={!checked && limitReached}
                                  onChange={event => setModifiers(current => ({
                                    ...current,
                                    [product.id]: event.target.checked
                                      ? [...selected, option.id]
                                      : selected.filter(id => id !== option.id),
                                  }))}
                                />
                                {option.name}
                                {option.priceDelta ? ` + ${option.priceDelta.toFixed(2)}` : ''}
                              </label>
                            );
                          })}
                        </div>
                      );
                    })}

                    <div className="store-product-bottom">
                      <strong>
                        {selectedVariant?.price.currencyCode ?? product.price?.currencyCode ?? 'INR'}{' '}
                        {(baseAmount + selectedModifierTotal(product, selected)).toFixed(2)}
                      </strong>
                      <button type="button" onClick={() => addToCart(product)}>
                        Add to order <ArrowRight size={14} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        <aside className="store-cart">
          <div className="store-section-heading">
            <div><span>YOUR SELECTION</span><h2>Your order</h2></div>
            <ShoppingBag size={18} />
          </div>

          {cart.length === 0 ? (
            <div className="empty-state">Your basket is waiting for something delicious.</div>
          ) : (
            cart.map((line, index) => (
              <div className="store-cart-line" key={`${line.productId}-${line.variantId}-${index}`}>
                <div>
                  <b>{line.productName}</b>
                  <small>{line.variantName ?? 'Standard'}</small>
                  <small>{line.unitAmount.toFixed(2)} each</small>
                </div>
                <div>
                  <button type="button" aria-label={`Decrease ${line.productName} quantity`} onClick={() => updateQuantity(index, -1)}>
                    <Minus size={13} />
                  </button>
                  <span>{line.quantity}</span>
                  <button type="button" aria-label={`Increase ${line.productName} quantity`} onClick={() => updateQuantity(index, 1)}>
                    <Plus size={13} />
                  </button>
                  <button type="button" aria-label={`Remove ${line.productName}`} onClick={() => setCart(current => current.filter((_, i) => i !== index))}>
                    <Trash2 size={13} />
                  </button>
                </div>
              </div>
            ))
          )}

          <div className="store-total">
            <span>Estimated subtotal</span>
            <b>{data?.branch.defaultCurrencyCode ?? 'INR'} {total.toFixed(2)}</b>
            <small>Tax and final totals are confirmed by the restaurant server.</small>
          </div>

          <label className="store-input">
            Your name (optional)
            <input value={name} onChange={event => setName(event.target.value)} placeholder="Name" maxLength={120} />
          </label>
          <label className="store-input">
            Phone (optional)
            <input type="tel" value={phone} onChange={event => setPhone(event.target.value)} placeholder="Mobile number" maxLength={20} autoComplete="tel" />
          </label>

          <button className="store-place" type="button" disabled={place.isPending || cart.length === 0} onClick={() => place.mutate()}>
            {place.isPending ? 'Placing order…' : 'Place order'}
          </button>

          {order && (
            <div className="store-order-status">
              <span>ORDER {order.orderNumber}</span>
              <b>{status.data?.status ?? order.status}</b>
              <small>
                {status.isError
                  ? 'Status refresh unavailable'
                  : status.isFetching
                    ? 'Refreshing status…'
                    : 'Status updates automatically'}
              </small>
              {latestPayment && (
                <small>
                  Payment: {latestPayment.status} · {latestPayment.currencyCode} {latestPayment.amount.toFixed(2)}
                </small>
              )}
              {latestPayment?.status === 'failed' && (
                <small>Payment was not completed. You can safely start a new payment attempt.</small>
              )}
              <div className="store-payment-actions">
                <button type="button" disabled={pay.isPending || paymentLocked} onClick={() => startPayment('Card')}>Pay by card</button>
                <button type="button" disabled={pay.isPending || paymentLocked} onClick={() => startPayment('Upi')}>Pay by UPI</button>
              </div>
            </div>
          )}

          {message && <p className="store-message" role="status">{message}</p>}
        </aside>
      </div>

      <footer className="store-footer">RestaurantOS · Secure guest ordering · No account required</footer>
    </main>
  );
}
