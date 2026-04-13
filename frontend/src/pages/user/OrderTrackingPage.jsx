import { useEffect, useMemo, useState } from 'react';
import { io } from 'socket.io-client';
import { Link, useParams } from 'react-router-dom';
import { apiClient, extractErrorMessage } from '../../api/client';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { Loading } from '../../components/common/Loading';
import { LocationPickerMap } from '../../components/common/LocationPickerMap';
import { StatusBadge } from '../../components/common/StatusBadge';

const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
const statusSequence = ['pending', 'confirmed', 'preparing', 'picked_up', 'delivered'];
const riderPlaceholderImage = 'https://picsum.photos/seed/rider-avatar-tracking/200/200';

export const OrderTrackingPage = () => {
  const { orderId } = useParams();

  const [tracking, setTracking] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadTracking = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await apiClient.get(`/orders/${orderId}/tracking`);
        setTracking(data.data);
      } catch (err) {
        setError(extractErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };

    loadTracking();
  }, [orderId]);

  useEffect(() => {
    const socket = io(socketUrl);
    socket.emit('join-order-room', orderId);

    socket.on('order-updated', (payload) => {
      if (String(payload.id) === String(orderId)) {
        setTracking((prev) => ({
          ...(prev || {}),
          id: payload.id,
          status: payload.status,
          rider: payload.rider,
          statusHistory: payload.statusHistory || prev?.statusHistory || [],
          updatedAt: payload.updatedAt,
        }));
      }
    });

    return () => {
      socket.disconnect();
    };
  }, [orderId]);

  const progressIndex = useMemo(() => {
    if (!tracking?.status) return 0;
    const index = statusSequence.indexOf(tracking.status);
    if (index === -1) {
      return tracking.status === 'cancelled' ? 0 : 0;
    }
    return index;
  }, [tracking?.status]);

  const progressPercentage = useMemo(() => {
    if (tracking?.status === 'cancelled') return 0;
    return ((progressIndex + 1) / statusSequence.length) * 100;
  }, [progressIndex, tracking?.status]);

  if (loading) {
    return (
      <div className="page-container">
        <Loading text="Preparing live tracking..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className="page-container">
        <Card className="space-y-3">
          <p className="text-sm text-rose-600">{error}</p>
          <Button as={Link} to="/orders" variant="outline">
            Back to Orders
          </Button>
        </Card>
      </div>
    );
  }

  return (
    <div className="page-container space-y-4 pb-20 sm:pb-6">
      {/* Header Card */}
      <Card className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1">
            <h1 className="text-xl font-bold text-ink-900 sm:text-2xl">Order #{orderId}</h1>
            <p className="mt-1 text-xs text-ink-500 sm:text-sm">
              {tracking?.updatedAt ? new Date(tracking.updatedAt).toLocaleString() : 'N/A'}
            </p>
          </div>
          <StatusBadge status={tracking?.status} />
        </div>

        {/* Progress Bar */}
        {tracking?.status !== 'cancelled' ? (
          <div className="space-y-3">
            <div className="relative h-2 overflow-hidden rounded-full bg-pink-100">
              <div
                className="h-full brand-gradient transition-all duration-500 ease-out"
                style={{ width: `${progressPercentage}%` }}
              />
            </div>
            
            {/* Status Labels - Mobile Optimized */}
            <div className="grid grid-cols-5 gap-1 text-center">
              {statusSequence.map((status, index) => (
                <div key={status} className="flex flex-col items-center">
                  <div
                    className={`mb-1 flex h-6 w-6 items-center justify-center rounded-full border-2 transition-all ${
                      index <= progressIndex
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-pink-200 bg-white text-ink-400'
                    }`}
                  >
                    {index < progressIndex ? (
                      <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    ) : (
                      <span className="text-xs font-bold">{index + 1}</span>
                    )}
                  </div>
                  <span
                    className={`text-[10px] font-semibold uppercase leading-tight sm:text-xs ${
                      index <= progressIndex ? 'text-brand-700' : 'text-ink-400'
                    }`}
                  >
                    {status.replace('_', ' ')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700 sm:px-4 sm:py-3">
            ❌ This order was cancelled.
          </div>
        )}
      </Card>

      {/* Rider Information Card */}
      {tracking?.rider && (
        <Card className="space-y-4">
          <h2 className="text-lg font-bold text-ink-900 sm:text-xl">Delivery Rider</h2>

          <div className="flex items-center gap-3 rounded-2xl border border-pink-100 bg-gradient-to-br from-rose-50/60 to-pink-50/40 p-3 sm:p-4">
            <img
              src={tracking.rider.profileImageUrl || riderPlaceholderImage}
              alt={tracking.rider.user?.fullName || `Rider ${tracking.rider.id}`}
              className="h-12 w-12 flex-shrink-0 rounded-full border-2 border-white object-cover shadow-sm sm:h-16 sm:w-16"
            />
            <div className="flex-1 space-y-1">
              <p className="text-sm font-bold text-ink-900 sm:text-base">
                {tracking.rider.user?.fullName || `Rider #${tracking.rider.id}`}
              </p>
              <p className="text-xs text-ink-600 sm:text-sm">
                📞 {tracking.rider.user?.phone || 'Not available'}
              </p>
            </div>
            {tracking.status === 'picked_up' && (
              <div className="flex-shrink-0">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-100">
                  <span className="text-xl">🏍️</span>
                </div>
              </div>
            )}
          </div>

          {/* Live Location Map */}
          {tracking.rider.currentLatitude && tracking.rider.currentLongitude && (
            <div className="overflow-hidden rounded-2xl border border-pink-100">
              <LocationPickerMap
                latitude={Number(tracking.rider.currentLatitude)}
                longitude={Number(tracking.rider.currentLongitude)}
                readOnly
                heightClass="h-48 sm:h-64"
              />
            </div>
          )}
        </Card>
      )}

      {/* Timeline Card */}
      <Card className="space-y-4">
        <h2 className="text-lg font-bold text-ink-900 sm:text-xl">Order Timeline</h2>
        <div className="space-y-3">
          {(tracking?.statusHistory || []).length === 0 ? (
            <p className="text-sm text-ink-500">No timeline events yet.</p>
          ) : (
            (tracking?.statusHistory || []).map((event, index) => (
              <div
                key={event.id}
                className="relative rounded-2xl border border-pink-100 bg-gradient-to-br from-white to-pink-50/30 p-3 sm:p-4"
              >
                {/* Timeline connector line */}
                {index < tracking.statusHistory.length - 1 && (
                  <div className="absolute left-6 top-12 h-full w-0.5 bg-pink-200 sm:left-7" />
                )}

                <div className="flex gap-3">
                  {/* Status Icon */}
                  <div className="relative z-10 flex-shrink-0">
                    <div className="flex h-8 w-8 items-center justify-center rounded-full border-2 border-brand-600 bg-brand-600 text-white shadow-sm sm:h-10 sm:w-10">
                      {event.status === 'delivered' ? '✓' : index + 1}
                    </div>
                  </div>

                  {/* Event Details */}
                  <div className="flex-1 space-y-2">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                      <StatusBadge status={event.status} />
                      <span className="text-xs text-ink-500">
                        {event.createdAt ? new Date(event.createdAt).toLocaleString() : 'N/A'}
                      </span>
                    </div>
                    {event.note && (
                      <p className="text-sm text-ink-600 leading-relaxed">{event.note}</p>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>

      {/* Floating Action Button - Mobile Only */}
      <div className="fixed bottom-0 left-0 right-0 z-10 border-t border-pink-100 bg-white p-4 shadow-lg sm:hidden">
        <Button as={Link} to="/orders" variant="outline" className="w-full">
          ← Back to Orders
        </Button>
      </div>

      {/* Desktop Back Button */}
      <div className="hidden sm:block">
        <Button as={Link} to="/orders" variant="outline">
          ← Back to Orders
        </Button>
      </div>
    </div>
  );
};
