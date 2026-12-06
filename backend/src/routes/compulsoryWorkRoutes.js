const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const uploadAttachment = require('../middlewares/attachmentUpload')
const works = require('../controllers/compulsoryWorkController')

const router = express.Router()
const authenticatedRoles = ['admin', 'faculty', 'mentor', 'student', 'parent']
const managementRoles = ['admin', 'faculty', 'mentor']

router.get('/', authMiddleware, authorizeRoles(...authenticatedRoles), works.listWorks)
router.get(
  '/students/:studentId',
  authMiddleware,
  authorizeRoles('parent'),
  works.listParentWorks,
)
router.post(
  '/',
  authMiddleware,
  authorizeRoles(...managementRoles),
  uploadAttachment,
  works.createWork,
)
router.get(
  '/:id/acknowledgments',
  authMiddleware,
  authorizeRoles(...managementRoles),
  works.getWorkAcknowledgments,
)
router.get(
  '/:id/attachment',
  authMiddleware,
  authorizeRoles(...authenticatedRoles),
  works.downloadWorkAttachment,
)
router.post(
  '/:id/acknowledge',
  authMiddleware,
  authorizeRoles('student'),
  works.acknowledgeWork,
)
router.put(
  '/:id',
  authMiddleware,
  authorizeRoles(...managementRoles),
  uploadAttachment,
  works.updateWork,
)
router.delete(
  '/:id',
  authMiddleware,
  authorizeRoles(...managementRoles),
  works.deleteWork,
)

module.exports = router
