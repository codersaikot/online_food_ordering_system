import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { apiClient, extractErrorMessage } from '../../api/client';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Loading } from '../../components/common/Loading';
import { StatusBadge } from '../../components/common/StatusBadge';
import { formatCurrency } from '../../utils/currency';

export const CheckoutSessionPage = () => {
  const { sessionId } = useParams();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    const fetchSession = async () => {
      setLoading(true);
      setError('');

      try {
        const { data } = await apiClient.get(`/checkout/sessions/${sessionId}`);
        setSession(data.data);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    fetchSession();
  }, [sessionId]);

  if (loading) {
    return (
      <div className="page-container">
        <Loading />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <Card>
          <p className="text-rose-600">{error}</p>
          <Button as={Link} to="/orders" className="mt-4">
            Back to Orders
          </Button>
        </Card>
      </div>
    );
  }

  if (!session) {
    return null;
  }

  return (
    <div className="page-container space-y-6">
      <Card>
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold text-ink-900">Checkout Session #{session.id}</h1>
            <p className="mt-1 text-sm text-ink-500">
              {session.sessionOrders?.length || 0} order{session.sessionOrders?.length !== 1 ? 's' : ''} from multiple restaurants
            </p>
          </div>
          <StatusBadge status={session.status} />
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-ink-500">Payment Method</p>
            <p className="mt-1 font-semibold text-ink-900">
              {session.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card'}
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-ink-500">Payment Status</p>
            <p className="mt-1">
              <StatusBadge status={session.paymentStatus} />
            </p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-ink-500">Delivery Address</p>
            <p className="mt-1 text-sm text-ink-900">{session.deliveryAddress}</p>
          </div>
          <div>
            <p className="text-xs uppercase tracking-wide text-ink-500">Grand Total</p>
            <p className="mt-1 text-2xl font-bold text-ink-900">
              {formatCurrency(Number(session.grandTotal))}
            </p>
          </div>
        </div>

        {session.notes && (
          <div className="mt-4 rounded-2xl border border-pink-100 bg-pink-50/50 p-3">
            <p className="text-xs uppercase tracking-wide text-ink-500">Notes</p>
            <p className="mt-1 text-sm text-ink-900">{session.notes}</p>
          </div>
        )}
      </Card>

      <div className="space-y-4">
        <h2 className="text-xl font-bold text-ink-900">Orders</h2>

        {session.sessionOrders?.map((sessionOrder) => {
          const order = sessionOrder.order;
          return (
            <Card key={order.id}>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h3 className="text-lg font-bold text-ink-900">
                    {order.restaurant?.name || 'Restaurant'}
                  </h3>
                  <p className="text-sm text-ink-500">Order #{order.id}</p>
                </div>
                <StatusBadge status={order.status} />
              </div>

              <div className="mt-4 space-y-2">
                {order.items?.map((item) => (
                  <div key={item.id} className="flex items-center justify-between text-sm">
                    <span className="text-ink-600">
                      {item.foodItem?.name || 'Item'} x {item.quantity}
                    </span>
                    <span className="font-semibold text-ink-900">
                      {formatCurrency(Number(item.totalPrice))}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-4 border-t border-pink-100 pt-4 space-y-2 text-sm">
                <div className="flex justify-between text-ink-600">
                  <span>Subtotal</span>
                  <span>{formatCurrency(Number(order.subtotal))}</span>
                </div>
                <div className="flex justify-between text-ink-600">
                  <span>Delivery Fee</span>
                  <span>{formatCurrency(Number(order.deliveryFee))}</span>
                </div>
                <div className="flex justify-between font-bold text-ink-900">
                  <span>Total</span>
                  <span>{formatCurrency(Number(order.total))}</span>
                </div>
              </div>

              <div className="mt-4">
                <Button as={Link} to={`/orders/${order.id}/tracking`} variant="outline" className="w-full sm:w-auto">
                  Track Order
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="bg-pink-50/50">
        <h3 className="text-lg font-bold text-ink-900">Session Summary</h3>
        <div className="mt-4 space-y-2 text-sm">
          <div className="flex justify-between text-ink-600">
            <span>Subtotal</span>
            <span>{formatCurrency(Number(session.subtotal))}</span>
          </div>
          <div className="flex justify-between text-ink-600">
            <span>Delivery Total</span>
            <span>{formatCurrency(Number(session.deliveryTotal))}</span>
          </div>
          <div className="flex justify-between text-ink-600">
            <span>Service Fee</span>
            <span>{formatCurrency(Number(session.serviceTotal))}</span>
          </div>
          {Number(session.discountTotal) > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Discount</span>
              <span>-{formatCurrency(Number(session.discountTotal))}</span>
            </div>
          )}
          <div className="border-t border-pink-200 pt-2 flex justify-between font-bold text-ink-900 text-base">
            <span>Grand Total</span>
            <span>{formatCurrency(Number(session.grandTotal))}</span>
          </div>
        </div>
      </Card>
    </div>
  );
};
