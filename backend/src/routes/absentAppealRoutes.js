const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const uploadAppealScreenshot = require('../config/multer')
const appeals = require('../controllers/absentAppealController')

const router = express.Router()

router.get(
  '/',
  authMiddleware,
  authorizeRoles('mentor', 'admin'),
  appeals.listReviewAppeals,
)
router.post(
  '/',
  authMiddleware,
  authorizeRoles('student'),
  uploadAppealScreenshot,
  appeals.submitAppeal,
)
router.get('/me', authMiddleware, authorizeRoles('student'), appeals.listStudentAppeals)
router.get(
  '/students/:studentId',
  authMiddleware,
  authorizeRoles('parent'),
  appeals.listParentAppeals,
)
router.patch(
  '/:id/review',
  authMiddleware,
  authorizeRoles('mentor', 'admin'),
  appeals.reviewAppeal,
)
router.get(
  '/:id/screenshot',
  authMiddleware,
  authorizeRoles('student', 'parent', 'faculty', 'mentor', 'admin'),
  appeals.downloadScreenshot,
)

module.exports = router
