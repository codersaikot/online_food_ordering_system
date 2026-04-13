# Phase 2 Quick Start Guide

## 🎉 Multi-Restaurant Checkout is Now Live!

### What's New

You can now order from multiple restaurants in a single checkout session. All orders are created together, tracked individually, but managed as one payment and delivery.

### How to Test

1. **Start the application:**
   ```bash
   npm run dev
   ```

2. **Browse and add items:**
   - Go to http://103.51.128.9:5173 (or your server IP)
   - Browse different restaurants
   - Add items from Restaurant A
   - Add items from Restaurant B
   - Add items from Restaurant C

3. **View your cart:**
   - Click cart icon
   - See items grouped by restaurant
   - Notice the Phase 2 feature banner

4. **Checkout options:**
   - **Single Restaurant:** Use `/checkout` (Phase 1)
   - **Multiple Restaurants:** Use `/checkout/multi` (Phase 2)

5. **Complete multi-restaurant checkout:**
   - Enter delivery address
   - Select payment method
   - Add notes (optional)
   - Click "Place X Orders"

6. **View session:**
   - Redirected to `/checkout/sessions/:id`
   - See all orders grouped together
   - Track each order individually
   - View consolidated totals

### API Testing

**Create Multi-Restaurant Session:**
```bash
curl -X POST http://103.51.128.9:5000/api/v1/checkout/sessions \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "restaurantGroups": [
      {
        "restaurantId": 1,
        "items": [{"foodItemId": 1, "quantity": 2}]
      },
      {
        "restaurantId": 2,
        "items": [{"foodItemId": 5, "quantity": 1}]
      }
    ],
    "deliveryAddress": "123 Main St, Dhaka",
    "paymentMethod": "cod"
  }'
```

**Get Session Details:**
```bash
curl http://103.51.128.9:5000/api/v1/checkout/sessions/1 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Key Features

✅ Order from unlimited restaurants in one checkout
✅ Per-restaurant delivery fee calculation
✅ Minimum order validation per restaurant
✅ Transaction-safe (all orders created or none)
✅ Individual order tracking
✅ Real-time updates for all child orders
✅ Backward compatible with Phase 1

### Database Changes

New tables created automatically:
- `checkout_sessions` - Session metadata
- `checkout_session_orders` - Links sessions to orders

No migration needed - tables auto-create on server start.

### Feature Flag

Enabled by default in `.env`:
```env
FEATURE_MULTI_RESTAURANT_CHECKOUT=true
```

### Routes Added

**Frontend:**
- `/checkout/multi` - Multi-restaurant checkout page
- `/checkout/sessions/:id` - Session detail page

**Backend:**
- `POST /api/v1/checkout/sessions` - Create session
- `GET /api/v1/checkout/sessions` - List sessions
- `GET /api/v1/checkout/sessions/:id` - Get session

### What Stays the Same

- Single-restaurant checkout still works (`/checkout`)
- Restaurant dashboard unchanged
- Rider dashboard unchanged
- Admin dashboard unchanged
- Order lifecycle unchanged
- All existing APIs work as before

### Troubleshooting

**Issue:** Cart only shows single checkout option
**Solution:** Add items from multiple restaurants

**Issue:** Minimum order error
**Solution:** Each restaurant has minimum order requirement - add more items

**Issue:** Transaction failed
**Solution:** Check all restaurants are approved and open

### Next Steps

Try these scenarios:
1. Order from 2 restaurants
2. Order from 3+ restaurants
3. Mix different cuisines
4. Track individual orders
5. View session summary

---

**Questions?** Check `PHASE2_IMPLEMENTATION.md` for full technical details.
