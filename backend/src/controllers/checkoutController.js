const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { ORDER_STATUSES } = require('../utils/constants');
const { emitOrderUpdate } = require('../services/socketService');
const {
  sequelize,
  Restaurant,
  FoodItem,
  Order,
  OrderItem,
  OrderStatusHistory,
  CheckoutSession,
  CheckoutSessionOrder,
  User,
  Rider,
} = require('../models');

const createCheckoutSession = asyncHandler(async (req, res) => {
  const { restaurantGroups, deliveryAddress, paymentMethod, notes } = req.body;

  if (!restaurantGroups || !Array.isArray(restaurantGroups) || restaurantGroups.length === 0) {
    throw new ApiError(400, 'Restaurant groups are required.');
  }

  if (!deliveryAddress || deliveryAddress.trim().length < 8) {
    throw new ApiError(400, 'Valid delivery address is required.');
  }

  const transaction = await sequelize.transaction();

  try {
    let sessionSubtotal = 0;
    let sessionDeliveryTotal = 0;
    const sessionServiceFee = 1.0;
    const ordersToCreate = [];

    for (const group of restaurantGroups) {
      const { restaurantId, items } = group;

      const restaurant = await Restaurant.findOne({
        where: {
          id: restaurantId,
          approvalStatus: 'approved',
          isOpen: true,
        },
      });

      if (!restaurant) {
        throw new ApiError(404, `Restaurant ${restaurantId} not found or unavailable.`);
      }

      const menuItems = await FoodItem.findAll({
        where: {
          id: items.map((item) => item.foodItemId),
          restaurantId,
          isAvailable: true,
        },
      });

      if (menuItems.length !== items.length) {
        throw new ApiError(400, `Some items from restaurant ${restaurantId} are invalid.`);
      }

      const menuById = menuItems.reduce((acc, item) => {
        acc[item.id] = item;
        return acc;
      }, {});

      const deliveryFee = Number(restaurant.deliveryFee ?? 2.5);
      const subtotal = items.reduce((sum, item) => {
        const menuItem = menuById[item.foodItemId];
        return sum + Number(menuItem.price) * Number(item.quantity);
      }, 0);

      if (subtotal < Number(restaurant.minOrder || 0)) {
        throw new ApiError(
          400,
          `Restaurant ${restaurant.name} requires minimum order of BDT ${Number(restaurant.minOrder).toFixed(2)}.`
        );
      }

      sessionSubtotal += subtotal;
      sessionDeliveryTotal += deliveryFee;

      ordersToCreate.push({
        restaurant,
        items,
        menuById,
        subtotal,
        deliveryFee,
        total: subtotal + deliveryFee,
      });
    }

    const grandTotal = sessionSubtotal + sessionDeliveryTotal + sessionServiceFee;

    const session = await CheckoutSession.create(
      {
        userId: req.user.id,
        status: 'pending',
        subtotal: sessionSubtotal,
        deliveryTotal: sessionDeliveryTotal,
        serviceTotal: sessionServiceFee,
        discountTotal: 0,
        grandTotal,
        paymentMethod: paymentMethod || 'cod',
        paymentStatus: 'pending',
        deliveryAddress: deliveryAddress.trim(),
        notes: notes?.trim() || null,
      },
      { transaction }
    );

    const createdOrders = [];

    for (const orderData of ordersToCreate) {
      const order = await Order.create(
        {
          userId: req.user.id,
          restaurantId: orderData.restaurant.id,
          status: ORDER_STATUSES.PENDING,
          subtotal: orderData.subtotal,
          deliveryFee: orderData.deliveryFee,
          total: orderData.total,
          deliveryAddress: deliveryAddress.trim(),
          paymentMethod: paymentMethod || 'cod',
          paymentStatus: 'pending',
          notes: notes?.trim() || null,
        },
        { transaction }
      );

      const orderItemsPayload = orderData.items.map((item) => {
        const menuItem = orderData.menuById[item.foodItemId];
        const unitPrice = Number(menuItem.price);
        const quantity = Number(item.quantity);

        return {
          orderId: order.id,
          foodItemId: menuItem.id,
          quantity,
          unitPrice,
          totalPrice: unitPrice * quantity,
        };
      });

      await OrderItem.bulkCreate(orderItemsPayload, { transaction });

      await OrderStatusHistory.create(
        {
          orderId: order.id,
          status: ORDER_STATUSES.PENDING,
          changedBy: req.user.id,
          note: 'Order placed via multi-restaurant checkout.',
        },
        { transaction }
      );

      await CheckoutSessionOrder.create(
        {
          checkoutSessionId: session.id,
          orderId: order.id,
          restaurantId: orderData.restaurant.id,
          restaurantSubtotal: orderData.subtotal,
          restaurantDeliveryFee: orderData.deliveryFee,
        },
        { transaction }
      );

      createdOrders.push(order);
    }

    await session.update({ status: 'completed' }, { transaction });

    await transaction.commit();

    const fullSession = await CheckoutSession.findByPk(session.id, {
      include: [
        {
          model: CheckoutSessionOrder,
          as: 'sessionOrders',
          include: [
            {
              model: Order,
              as: 'order',
              include: [
                { model: OrderItem, as: 'items', include: [{ model: FoodItem, as: 'foodItem' }] },
                { model: Restaurant, as: 'restaurant' },
              ],
            },
          ],
        },
      ],
    });

    for (const order of createdOrders) {
      const fullOrder = await Order.findByPk(order.id, {
        include: [
          { model: OrderItem, as: 'items', include: [{ model: FoodItem, as: 'foodItem' }] },
          { model: Restaurant, as: 'restaurant' },
          { model: User, as: 'customer', attributes: ['id', 'fullName', 'phone'] },
        ],
      });
      emitOrderUpdate(fullOrder);
    }

    return sendSuccess(res, fullSession, 'Checkout session created successfully.', 201);
  } catch (error) {
    await transaction.rollback();
    throw error;
  }
});

const getCheckoutSession = asyncHandler(async (req, res) => {
  const { sessionId } = req.params;

  const session = await CheckoutSession.findByPk(sessionId, {
    include: [
      {
        model: CheckoutSessionOrder,
        as: 'sessionOrders',
        include: [
          {
            model: Order,
            as: 'order',
            include: [
              { model: OrderItem, as: 'items', include: [{ model: FoodItem, as: 'foodItem' }] },
              { model: Restaurant, as: 'restaurant' },
              {
                model: Rider,
                as: 'rider',
                include: [{ model: User, as: 'user', attributes: ['id', 'fullName', 'phone'] }],
              },
              { model: OrderStatusHistory, as: 'statusHistory' },
            ],
          },
          { model: Restaurant, as: 'restaurant' },
        ],
      },
      { model: User, as: 'customer', attributes: ['id', 'fullName', 'phone', 'email'] },
    ],
  });

  if (!session) {
    throw new ApiError(404, 'Checkout session not found.');
  }

  if (session.userId !== req.user.id && req.user.role !== 'admin') {
    throw new ApiError(403, 'Forbidden.');
  }

  return sendSuccess(res, session, 'Checkout session fetched.');
});

const listCheckoutSessions = asyncHandler(async (req, res) => {
  const where = {};

  if (req.user.role === 'user') {
    where.userId = req.user.id;
  }

  const sessions = await CheckoutSession.findAll({
    where,
    include: [
      {
        model: CheckoutSessionOrder,
        as: 'sessionOrders',
        include: [
          {
            model: Order,
            as: 'order',
            include: [{ model: Restaurant, as: 'restaurant' }],
          },
        ],
      },
    ],
    order: [['id', 'DESC']],
  });

  return sendSuccess(res, sessions, 'Checkout sessions fetched.');
});

module.exports = {
  createCheckoutSession,
  getCheckoutSession,
  listCheckoutSessions,
};
