import { useMemo, useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { apiClient, extractErrorMessage } from '../../api/client';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { CartSummary } from '../../components/common/CartSummary';
import { EmptyState } from '../../components/common/EmptyState';
import { InputField } from '../../components/common/InputField';
import { SelectField } from '../../components/common/SelectField';
import { LocationPickerMap } from '../../components/common/LocationPickerMap';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import { formatCurrency } from '../../utils/currency';

export const CheckoutPage = () => {
  const navigate = useNavigate();
  const toast = useToast();
  const { isAuthenticated } = useAuth();
  const { items, subtotal, clearCart, restaurantIds, groupedByRestaurant } = useCart();

  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('cod');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [showMap, setShowMap] = useState(false);
  const [location, setLocation] = useState({ latitude: 23.8103, longitude: 90.4125 }); // Default: Dhaka
  const [isLoadingLocation, setIsLoadingLocation] = useState(false);
  const [locationError, setLocationError] = useState('');

  const singleRestaurant = restaurantIds.length === 1;

  const summaryItems = useMemo(() => groupedByRestaurant[0]?.items || [], [groupedByRestaurant]);

  // Get user's current location with high accuracy GPS
  const getCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser');
      return;
    }

    setIsLoadingLocation(true);
    setLocationError('');

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const newLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setLocation(newLocation);
        setDeliveryAddress(
          `Lat: ${newLocation.latitude.toFixed(6)}, Lng: ${newLocation.longitude.toFixed(6)}`
        );
        setIsLoadingLocation(false);
        toast?.addToast({
          variant: 'success',
          title: 'Location detected',
          description: 'Your current location has been set.',
          duration: 2000,
        });
      },
      (error) => {
        setIsLoadingLocation(false);
        let errorMessage = 'Unable to get your location';
        
        switch (error.code) {
          case error.PERMISSION_DENIED:
            errorMessage = 'Location permission denied. Please enable location access.';
            break;
          case error.POSITION_UNAVAILABLE:
            errorMessage = 'Location information unavailable.';
            break;
          case error.TIMEOUT:
            errorMessage = 'Location request timed out.';
            break;
        }
        
        setLocationError(errorMessage);
        toast?.addToast({
          variant: 'error',
          title: 'Location Error',
          description: errorMessage,
        });
      },
      {
        enableHighAccuracy: true, // Use GPS for high accuracy
        timeout: 10000, // 10 second timeout
        maximumAge: 0, // Don't use cached position
      }
    );
  };

  // Auto-detect location when map is shown
  useEffect(() => {
    if (showMap && !deliveryAddress) {
      getCurrentLocation();
    }
  }, [showMap]);

  useEffect(() => {
    if (!isAuthenticated) {
      toast?.addToast({
        variant: 'info',
        title: 'Login Required',
        description: 'Please login to complete your order. Your cart items are saved.',
      });
      navigate('/login?redirect=/checkout');
    }
  }, [isAuthenticated, navigate, toast]);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (items.length === 0) {
      setError('Your cart is empty.');
      return;
    }

    if (!singleRestaurant) {
      setError('Checkout currently supports one restaurant per order.');
      return;
    }

    if (deliveryAddress.trim().length < 8) {
      setError('Please enter a detailed delivery address.');
      return;
    }

    setIsSubmitting(true);

    try {
      const payload = {
        restaurantId: restaurantIds[0],
        deliveryAddress: deliveryAddress.trim(),
        paymentMethod,
        notes: notes.trim(),
        items: items.map((item) => ({
          foodItemId: item.id,
          quantity: item.quantity,
        })),
      };

      const { data } = await apiClient.post('/orders', payload);

      clearCart();
      toast?.addToast({
        variant: 'success',
        title: 'Order placed',
        description: `Order #${data.data.id} has been created successfully.`,
      });
      navigate(`/orders/${data.data.id}/tracking`);
    } catch (err) {
      const message = extractErrorMessage(err);
      setError(message);
      toast?.addToast({ variant: 'error', title: 'Order failed', description: message });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!items.length) {
    return (
      <div className="page-container">
        <EmptyState
          title="No items to checkout"
          description="Add some dishes to your cart and come back to checkout."
          actionLabel="Back to Home"
          onAction={() => navigate('/')}
        />
      </div>
    );
  }

  return (
    <div className="page-container grid gap-6 lg:grid-cols-[2fr,1fr]">
      <section className="space-y-4">
        <Card>
          <h1 className="text-3xl font-bold text-ink-900">Checkout</h1>
          <p className="mt-1 text-sm text-ink-500">Confirm your delivery details and payment method.</p>
        </Card>

        {!singleRestaurant && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
            Single-restaurant checkout is active in this phase. Keep cart items from one restaurant.
          </div>
        )}

        <Card>
          <form className="space-y-4" onSubmit={onSubmit}>
            <div>
              <div className="flex items-center justify-between">
                <label className="label" htmlFor="deliveryAddress">
                  Delivery Address
                </label>
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setShowMap(!showMap)}
                  className="text-xs"
                >
                  {showMap ? '📝 Enter Manually' : '📍 Pick on Map'}
                </Button>
              </div>
              
              {showMap ? (
                <div className="space-y-3">
                  {isLoadingLocation && (
                    <div className="rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm text-brand-700">
                      📍 Detecting your location using GPS...
                    </div>
                  )}
                  
                  {locationError && (
                    <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      ⚠️ {locationError}
                    </div>
                  )}
                  
                  <div className="flex items-center justify-between rounded-2xl border border-pink-100 bg-pink-50/50 px-4 py-3">
                    <div className="flex items-center gap-2 text-sm text-ink-700">
                      <span className="text-lg">📍</span>
                      <span>
                        {location.latitude.toFixed(6)}, {location.longitude.toFixed(6)}
                      </span>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      onClick={getCurrentLocation}
                      disabled={isLoadingLocation}
                      className="text-xs"
                    >
                      {isLoadingLocation ? '⏳ Locating...' : '🔄 Refresh GPS'}
                    </Button>
                  </div>
                  
                  <div className="overflow-hidden rounded-2xl border border-pink-100">
                    <LocationPickerMap
                      latitude={location.latitude}
                      longitude={location.longitude}
                      onLocationChange={(lat, lng) => {
                        setLocation({ latitude: lat, longitude: lng });
                        setDeliveryAddress(`Lat: ${lat.toFixed(6)}, Lng: ${lng.toFixed(6)}`);
                      }}
                      heightClass="h-64 sm:h-80"
                    />
                  </div>
                  <p className="text-xs text-ink-500">
                    📍 Your GPS location is shown. Drag the marker to adjust, or click "Refresh GPS" to update.
                  </p>
                  <InputField
                    label="Address Details (Optional)"
                    id="addressDetails"
                    value={deliveryAddress.includes('Lat:') ? '' : deliveryAddress}
                    onChange={(event) => {
                      const coords = `Lat: ${location.latitude.toFixed(6)}, Lng: ${location.longitude.toFixed(6)}`;
                      const details = event.target.value;
                      setDeliveryAddress(details ? `${coords}\n${details}` : coords);
                    }}
                    placeholder="Apartment, floor, building name, landmarks"
                  />
                </div>
              ) : (
                <InputField
                  id="deliveryAddress"
                  value={deliveryAddress}
                  onChange={(event) => setDeliveryAddress(event.target.value)}
                  placeholder="House, street, area, city"
                  required
                />
              )}
            </div>

            <SelectField
              label="Payment Method"
              id="paymentMethod"
              value={paymentMethod}
              onChange={(event) => setPaymentMethod(event.target.value)}
              options={[
                { value: 'cod', label: 'Cash on Delivery' },
                { value: 'stripe_mock', label: 'Card (Stripe Mock)' },
              ]}
            />

            <div>
              <label className="label" htmlFor="notes">
                Notes (optional)
              </label>
              <textarea
                id="notes"
                className="input min-h-24"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
                placeholder="Add instructions for rider or restaurant"
              />
            </div>

            {error && <p className="text-sm text-rose-600">{error}</p>}

            <Button type="submit" disabled={isSubmitting || !singleRestaurant}>
              {isSubmitting ? 'Placing Order...' : 'Place Order'}
            </Button>
          </form>
        </Card>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
        <Card className="space-y-3">
          <h3 className="text-lg font-bold text-ink-900">Items</h3>
          {summaryItems.map((item) => (
            <div key={item.id} className="flex items-center justify-between text-sm">
              <span className="text-ink-600">
                {item.name} x {item.quantity}
              </span>
              <span className="font-bold text-ink-900">
                {formatCurrency(Number(item.price) * Number(item.quantity))}
              </span>
            </div>
          ))}
        </Card>

        <CartSummary
          subtotal={subtotal}
          deliveryFee={2.5}
          serviceFee={1}
        />
      </aside>
    </div>
  );
};
