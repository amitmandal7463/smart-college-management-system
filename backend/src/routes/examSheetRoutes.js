const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const uploadAttachment = require('../middlewares/attachmentUpload')
const sheets = require('../controllers/examSheetController')

const router = express.Router()
const readableRoles = ['admin', 'faculty', 'mentor', 'student', 'parent']

router.get(
  '/students/:studentId',
  authMiddleware,
  authorizeRoles('parent'),
  sheets.listParentSheets,
)
router.get('/', authMiddleware, authorizeRoles(...readableRoles), sheets.listSheets)
router.post(
  '/',
  authMiddleware,
  authorizeRoles('admin', 'faculty'),
  uploadAttachment,
  sheets.uploadSheet,
)
router.get(
  '/:id/download',
  authMiddleware,
  authorizeRoles(...readableRoles),
  sheets.downloadSheet,
)
router.delete('/:id', authMiddleware, authorizeRoles('admin', 'faculty'), sheets.deleteSheet)

module.exports = router
