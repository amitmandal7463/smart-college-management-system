const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const uploadAvatar = require('../middlewares/avatarUpload')
const { getAvatar, uploadAvatarImage } = require('../controllers/avatarController')
const {
  activateAccount,
  changePassword,
  getMe,
  login,
} = require('../controllers/authController')

const router = express.Router()

router.post('/login', login)
router.post('/activate-account', activateAccount)
router.patch('/change-password', authMiddleware, changePassword)
router.get('/me', authMiddleware, getMe)
router.post('/avatar', authMiddleware, uploadAvatar, uploadAvatarImage)
router.get('/avatar/:userId', authMiddleware, getAvatar)

module.exports = router
