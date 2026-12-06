const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const uploadAttachment = require('../middlewares/attachmentUpload')
const notices = require('../controllers/noticeController')

const router = express.Router()
const authenticatedRoles = ['admin', 'faculty', 'mentor', 'student', 'parent']
const managementRoles = ['admin', 'faculty', 'mentor']

router.get('/', authMiddleware, authorizeRoles(...authenticatedRoles), notices.listNotices)
router.post(
  '/',
  authMiddleware,
  authorizeRoles(...managementRoles),
  uploadAttachment,
  notices.createNotice,
)
router.get(
  '/:id/attachment',
  authMiddleware,
  authorizeRoles(...authenticatedRoles),
  notices.downloadNoticeAttachment,
)
router.put(
  '/:id',
  authMiddleware,
  authorizeRoles(...managementRoles),
  uploadAttachment,
  notices.updateNotice,
)
router.delete(
  '/:id',
  authMiddleware,
  authorizeRoles(...managementRoles),
  notices.deleteNotice,
)

module.exports = router
