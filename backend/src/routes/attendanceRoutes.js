const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const attendance = require('../controllers/attendanceController')

const router = express.Router()

router.get(
  '/faculty/subjects',
  authMiddleware,
  authorizeRoles('faculty'),
  attendance.listFacultySubjects,
)
router.get(
  '/subjects/:subjectId/roster',
  authMiddleware,
  authorizeRoles('faculty'),
  attendance.getSubjectRoster,
)
router.post(
  '/subjects/:subjectId/records',
  authMiddleware,
  authorizeRoles('faculty'),
  attendance.saveSubjectAttendance,
)
router.put(
  '/subjects/:subjectId/records',
  authMiddleware,
  authorizeRoles('faculty'),
  attendance.saveSubjectAttendance,
)
router.get('/me', authMiddleware, authorizeRoles('student'), attendance.getMyAttendance)
router.get(
  '/students/:studentId',
  authMiddleware,
  authorizeRoles('parent'),
  attendance.getLinkedStudentAttendance,
)

module.exports = router
