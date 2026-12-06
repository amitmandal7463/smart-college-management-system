const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const seatings = require('../controllers/examSeatingController')

const router = express.Router()

router.get('/me', authMiddleware, authorizeRoles('student'), seatings.getMySeatings)
router.get(
  '/students/:studentId',
  authMiddleware,
  authorizeRoles('parent'),
  seatings.getLinkedStudentSeatings,
)
router.get('/', authMiddleware, authorizeRoles('admin'), seatings.listAllSeatings)
router.post('/bulk', authMiddleware, authorizeRoles('admin'), seatings.bulkAssignSeatings)
router.post('/', authMiddleware, authorizeRoles('admin'), seatings.createSeating)
router.put('/:id', authMiddleware, authorizeRoles('admin'), seatings.updateSeating)
router.delete('/:id', authMiddleware, authorizeRoles('admin'), seatings.deleteSeating)

module.exports = router
