import { useMemo, useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { apiClient, extractErrorMessage } from '../../api/client';
import { Button } from '../../components/common/Button';
import { Card } from '../../components/common/Card';
import { EmptyState } from '../../components/common/EmptyState';
import { InputField } from '../../components/common/InputField';
import { SelectField } from '../../components/common/SelectField';
import { LocationPickerMap } from '../../components/common/LocationPickerMap';
import { useCart } from '../../hooks/useCart';
import { useToast } from '../../hooks/useToast';
import { useAuth } from '../../hooks/useAuth';
import { formatCurrency } from '../../utils/currency';

export const MultiRestaurantCheckoutPage = () => {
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

  const serviceFee = 1.0;
  const deliveryTotal = useMemo(() => {
    return groupedByRestaurant.reduce((sum, group) => sum + 2.5, 0);
  }, [groupedByRestaurant]);

  const grandTotal = subtotal + deliveryTotal + serviceFee;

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
      navigate('/login?redirect=/checkout/multi');
    }
  }, [isAuthenticated, navigate, toast]);

  const onSubmit = async (event) => {
    event.preventDefault();
    setError('');

    if (items.length === 0) {
      setError('Your cart is empty.');
      return;
    }

    if (deliveryAddress.trim().length < 8) {
      setError('Please enter a detailed delivery address.');
      return;
    }

    setIsSubmitting(true);

    try {
      const restaurantGroups = groupedByRestaurant.map((group) => ({
        restaurantId: group.restaurantId,
        items: group.items.map((item) => ({
          foodItemId: item.id,
          quantity: item.quantity,
        })),
      }));

      const payload = {
        restaurantGroups,
        deliveryAddress: deliveryAddress.trim(),
        paymentMethod,
        notes: notes.trim(),
      };

      const { data } = await apiClient.post('/checkout/sessions', payload);

      clearCart();
      toast?.addToast({
        variant: 'success',
        title: 'Orders placed',
        description: `Checkout session #${data.data.id} created with ${restaurantGroups.length} orders.`,
      });
      navigate(`/checkout/sessions/${data.data.id}`);
    } catch (err) {
      const message = extractErrorMessage(err);
      setError(message);
      toast?.addToast({ variant: 'error', title: 'Checkout failed', description: message });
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
          <h1 className="text-3xl font-bold text-ink-900">Multi-Restaurant Checkout</h1>
          <p className="mt-1 text-sm text-ink-500">
            Order from {restaurantIds.length} restaurant{restaurantIds.length > 1 ? 's' : ''} in one checkout.
          </p>
        </Card>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          🎉 Phase 2 Feature: You can now order from multiple restaurants at once!
        </div>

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
                placeholder="Add instructions for riders or restaurants"
              />
            </div>

            {error && <p className="text-sm text-rose-600">{error}</p>}

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? 'Placing Orders...' : `Place ${restaurantIds.length} Order${restaurantIds.length > 1 ? 's' : ''}`}
            </Button>
          </form>
        </Card>
      </section>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:h-fit">
        {groupedByRestaurant.map((group, index) => (
          <Card key={group.restaurantId} className="space-y-3">
            <h3 className="text-lg font-bold text-ink-900">
              {group.restaurantName || `Restaurant ${index + 1}`}
            </h3>
            {group.items.map((item) => (
              <div key={item.id} className="flex items-center justify-between text-sm">
                <span className="text-ink-600">
                  {item.name} x {item.quantity}
                </span>
                <span className="font-bold text-ink-900">
                  {formatCurrency(Number(item.price) * Number(item.quantity))}
                </span>
              </div>
            ))}
            <div className="border-t border-pink-100 pt-2 text-sm">
              <div className="flex justify-between text-ink-600">
                <span>Delivery Fee</span>
                <span>{formatCurrency(2.5)}</span>
              </div>
            </div>
          </Card>
        ))}

        <Card className="space-y-3">
          <h3 className="text-lg font-bold text-ink-900">Order Summary</h3>
          <div className="space-y-2 text-sm">
            <div className="flex justify-between text-ink-600">
              <span>Subtotal</span>
              <span>{formatCurrency(subtotal)}</span>
            </div>
            <div className="flex justify-between text-ink-600">
              <span>Delivery Total ({restaurantIds.length} restaurant{restaurantIds.length > 1 ? 's' : ''})</span>
              <span>{formatCurrency(deliveryTotal)}</span>
            </div>
            <div className="flex justify-between text-ink-600">
              <span>Service Fee</span>
              <span>{formatCurrency(serviceFee)}</span>
            </div>
            <div className="border-t border-pink-200 pt-2 flex justify-between font-bold text-ink-900">
              <span>Grand Total</span>
              <span>{formatCurrency(grandTotal)}</span>
            </div>
          </div>
        </Card>
      </aside>
    </div>
  );
};
