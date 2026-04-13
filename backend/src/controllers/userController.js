const bcrypt = require('bcryptjs');
const asyncHandler = require('../utils/asyncHandler');
const ApiError = require('../utils/ApiError');
const { sendSuccess } = require('../utils/response');
const { getUploadedFileUrl } = require('../config/cloudinary');
const { User, Address, Order } = require('../models');

const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findByPk(req.user.id, {
    attributes: { exclude: ['password'] },
    include: [{ model: Address, as: 'addresses' }],
  });

  // Get order statistics
  const totalOrders = await Order.count({ where: { userId: req.user.id } });
  const activeOrders = await Order.count({
    where: {
      userId: req.user.id,
      status: ['pending', 'confirmed', 'preparing', 'picked_up'],
    },
  });

  const userData = user.toJSON();
  userData.stats = {
    totalOrders,
    activeOrders,
    savedAddresses: user.addresses?.length || 0,
  };

  return sendSuccess(res, userData, 'Profile fetched.');
});

const updateProfile = asyncHandler(async (req, res) => {
  const { fullName, phone, dateOfBirth, gender } = req.body;

  await req.user.update({
    fullName: fullName ?? req.user.fullName,
    phone: phone ?? req.user.phone,
    dateOfBirth: dateOfBirth ?? req.user.dateOfBirth,
    gender: gender ?? req.user.gender,
  });

  const updatedUser = await User.findByPk(req.user.id, {
    attributes: { exclude: ['password'] },
  });

  return sendSuccess(res, updatedUser, 'Profile updated.');
});

const uploadProfilePicture = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'Profile picture is required.');
  }

  const imageUrl = getUploadedFileUrl(req, req.file);
  if (!imageUrl) {
    throw new ApiError(500, 'Failed to upload profile picture.');
  }

  await req.user.update({ profileImageUrl: imageUrl });

  const updatedUser = await User.findByPk(req.user.id, {
    attributes: { exclude: ['password'] },
  });

  return sendSuccess(res, updatedUser, 'Profile picture updated.');
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  if (!currentPassword || !newPassword) {
    throw new ApiError(400, 'Current password and new password are required.');
  }

  if (newPassword.length < 6) {
    throw new ApiError(400, 'New password must be at least 6 characters.');
  }

  const isValidPassword = await bcrypt.compare(currentPassword, req.user.password);
  if (!isValidPassword) {
    throw new ApiError(401, 'Current password is incorrect.');
  }

  const hashedPassword = await bcrypt.hash(newPassword, 10);
  await req.user.update({ password: hashedPassword });

  return sendSuccess(res, null, 'Password changed successfully.');
});

const addAddress = asyncHandler(async (req, res) => {
  const { label, line1, line2, city, state, postalCode, latitude, longitude, isDefault } = req.body;

  if (!line1 || !city) {
    throw new ApiError(422, 'line1 and city are required.');
  }

  if (isDefault) {
    await Address.update({ isDefault: false }, { where: { userId: req.user.id } });
  }

  const address = await Address.create({
    userId: req.user.id,
    label: label || 'home',
    line1,
    line2,
    city,
    state,
    postalCode,
    latitude,
    longitude,
    isDefault: Boolean(isDefault),
  });

  return sendSuccess(res, address, 'Address added.', 201);
});

const setDefaultAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;
  const address = await Address.findOne({ where: { id: addressId, userId: req.user.id } });

  if (!address) {
    throw new ApiError(404, 'Address not found.');
  }

  await Address.update({ isDefault: false }, { where: { userId: req.user.id } });
  await address.update({ isDefault: true });

  return sendSuccess(res, address, 'Default address updated.');
});

const updateAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;
  const { label, line1, line2, city, state, postalCode, latitude, longitude } = req.body;

  const address = await Address.findOne({ where: { id: addressId, userId: req.user.id } });

  if (!address) {
    throw new ApiError(404, 'Address not found.');
  }

  await address.update({
    label: label ?? address.label,
    line1: line1 ?? address.line1,
    line2: line2 ?? address.line2,
    city: city ?? address.city,
    state: state ?? address.state,
    postalCode: postalCode ?? address.postalCode,
    latitude: latitude ?? address.latitude,
    longitude: longitude ?? address.longitude,
  });

  return sendSuccess(res, address, 'Address updated.');
});

const deleteAddress = asyncHandler(async (req, res) => {
  const { addressId } = req.params;
  const address = await Address.findOne({ where: { id: addressId, userId: req.user.id } });

  if (!address) {
    throw new ApiError(404, 'Address not found.');
  }

  await address.destroy();

  return sendSuccess(res, null, 'Address deleted.');
});

module.exports = {
  getProfile,
  updateProfile,
  uploadProfilePicture,
  changePassword,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
};
