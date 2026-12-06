const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const holidays = require('../controllers/holidayController')

const router = express.Router()

router.get(
  '/',
  authMiddleware,
  authorizeRoles('admin', 'faculty', 'mentor', 'student', 'parent'),
  holidays.listHolidays,
)
router.post('/', authMiddleware, authorizeRoles('admin'), holidays.createHoliday)
router.delete('/:id', authMiddleware, authorizeRoles('admin'), holidays.deleteHoliday)

module.exports = router
