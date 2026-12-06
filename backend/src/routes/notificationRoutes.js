const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const notifications = require('../controllers/notificationController')

const router = express.Router()
const allRoles = ['admin', 'faculty', 'mentor', 'student', 'parent']

router.get(
  '/dispatch-logs',
  authMiddleware,
  authorizeRoles('admin', 'mentor'),
  notifications.listDispatchLogs,
)
router.get('/', authMiddleware, authorizeRoles(...allRoles), notifications.listNotifications)
router.patch('/read-all', authMiddleware, authorizeRoles(...allRoles), notifications.markAllNotificationsRead)
router.patch('/:id/read', authMiddleware, authorizeRoles(...allRoles), notifications.markNotificationRead)

module.exports = router
