const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const marks = require('../controllers/midtermMarkController')

const router = express.Router()

router.get('/me', authMiddleware, authorizeRoles('student'), marks.getMyMarks)
router.get(
  '/students/:studentId',
  authMiddleware,
  authorizeRoles('parent'),
  marks.getLinkedStudentMarks,
)
router.get(
  '/subjects/:subjectId/students',
  authMiddleware,
  authorizeRoles('faculty'),
  marks.listFacultySubjectStudents,
)
router.get(
  '/subjects/:subjectId',
  authMiddleware,
  authorizeRoles('faculty'),
  marks.listFacultySubjectMarks,
)
router.get(
  '/',
  authMiddleware,
  authorizeRoles('admin', 'mentor'),
  marks.listDepartmentMarks,
)
router.post('/', authMiddleware, authorizeRoles('faculty'), marks.saveMark)
router.put('/:id', authMiddleware, authorizeRoles('faculty'), marks.updateMark)

module.exports = router
