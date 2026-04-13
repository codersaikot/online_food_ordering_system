const router = require('express').Router();
const multer = require('multer');
const { cloudinaryStorage, diskStorage, hasCloudinaryConfig } = require('../config/cloudinary');
const auth = require('../middleware/auth');
const asyncHandler = require('../utils/asyncHandler');
const {
  getProfile,
  updateProfile,
  uploadProfilePicture,
  changePassword,
  addAddress,
  updateAddress,
  deleteAddress,
  setDefaultAddress,
} = require('../controllers/userController');

const upload = multer({ 
  storage: hasCloudinaryConfig ? cloudinaryStorage : diskStorage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype.startsWith('image/')) cb(null, true);
    else cb(new Error('Only image files are allowed.'), false);
  },
});

router.get('/profile', auth, getProfile);
router.put('/profile', auth, updateProfile);
router.patch('/profile', auth, updateProfile);
router.post('/profile/avatar', auth, upload.single('avatar'), uploadProfilePicture);
router.put('/password', auth, changePassword);

router.get('/addresses', auth, asyncHandler(async (req, res) => {
  const { Address } = require('../models');
  const addresses = await Address.findAll({ 
    where: { userId: req.user.id },
    order: [['isDefault', 'DESC'], ['createdAt', 'DESC']]
  });
  res.json(addresses);
}));
router.post('/addresses', auth, addAddress);
router.put('/addresses/:addressId', auth, updateAddress);
router.delete('/addresses/:addressId', auth, deleteAddress);
router.patch('/addresses/:addressId/default', auth, setDefaultAddress);

module.exports = router;
