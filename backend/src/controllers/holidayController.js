const { Op, UniqueConstraintError } = require('sequelize')
const { Department, Holiday, User } = require('../models')
const { parseId } = require('./adminUtils')

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  if (value < '1000-01-01') return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function serializeHoliday(holiday) {
  return {
    id: holiday.id,
    title: holiday.title,
    holiday_date: holiday.holidayDate,
    description: holiday.description,
    department_id: holiday.departmentId,
    reminder_sent: holiday.reminderSent,
    created_by: holiday.createdBy,
    created_at: holiday.createdAt,
    updated_at: holiday.updatedAt,
    department: holiday.department || undefined,
    creator: holiday.creator || undefined,
  }
}

async function getAudienceDepartmentId(user) {
  if (user.role !== 'parent') return { valid: true, departmentId: user.department_id }
  if (!user.parent_of_student_id) return { valid: false, departmentId: null }
  const student = await User.findByPk(user.parent_of_student_id, {
    attributes: ['id', 'role', 'isActive', 'departmentId'],
  })
  if (!student || student.role !== 'student' || !student.isActive) {
    return { valid: false, departmentId: null }
  }
  return { valid: true, departmentId: student.departmentId }
}

async function listHolidays(req, res, next) {
  try {
    const audience = await getAudienceDepartmentId(req.user)
    if (!audience.valid) {
      return res.status(403).json({ error: 'A linked student is required to view holidays' })
    }
    const departmentId = audience.departmentId

    const where = {}
    if (req.user.role !== 'admin') {
      where[Op.or] = [{ departmentId: null }, { departmentId }]
    } else if (req.query.department_id !== undefined) {
      const requestedDepartmentId = parseId(req.query.department_id)
      if (!requestedDepartmentId) {
        return res.status(400).json({ error: 'department_id must be a positive integer' })
      }
      where[Op.or] = [{ departmentId: null }, { departmentId: requestedDepartmentId }]
    }

    if (req.query.upcoming !== undefined) {
      if (!['true', 'false'].includes(req.query.upcoming)) {
        return res.status(400).json({ error: 'upcoming must be true or false' })
      }
      if (req.query.upcoming === 'true') {
        where.holidayDate = { [Op.gte]: new Date().toISOString().slice(0, 10) }
      }
    }

    const holidays = await Holiday.findAll({
      where,
      include: [
        { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
        { model: User, as: 'creator', attributes: ['id', 'name', 'role'] },
      ],
      order: [['holidayDate', 'ASC']],
    })
    return res.json(holidays.map(serializeHoliday))
  } catch (error) {
    return next(error)
  }
}

async function createHoliday(req, res, next) {
  const body = req.body || {}
  const title = typeof body.title === 'string' ? body.title.trim() : ''
  const description =
    typeof body.description === 'string' && body.description.trim()
      ? body.description.trim()
      : null
  const holidayDate = body.holiday_date
  const hasDepartmentId =
    body.department_id !== undefined &&
    body.department_id !== null &&
    body.department_id !== ''
  const departmentId = hasDepartmentId ? parseId(body.department_id) : null

  if (!title || title.length > 200) {
    return res.status(400).json({ error: 'title is required and must be at most 200 characters' })
  }
  if (!isDateOnly(holidayDate)) {
    return res.status(400).json({ error: 'holiday_date must be a valid YYYY-MM-DD date' })
  }
  if (hasDepartmentId && !departmentId) {
    return res.status(400).json({ error: 'department_id must be a positive integer or null' })
  }

  try {
    if (departmentId && !(await Department.findByPk(departmentId))) {
      return res.status(400).json({ error: 'department_id does not identify an existing department' })
    }
    if (await Holiday.findOne({ where: { holidayDate } })) {
      return res.status(409).json({ error: 'A holiday is already scheduled for this date' })
    }

    const holiday = await Holiday.create({
      title,
      holidayDate,
      description,
      departmentId,
      reminderSent: false,
      createdBy: req.user.id,
    })
    return res.status(201).json(serializeHoliday(holiday))
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return res.status(409).json({ error: 'A holiday is already scheduled for this date' })
    }
    return next(error)
  }
}

async function deleteHoliday(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid holiday id' })

  try {
    const holiday = await Holiday.findByPk(id)
    if (!holiday) return res.status(404).json({ error: 'Holiday not found' })
    await holiday.destroy()
    return res.json({ message: 'Holiday deleted' })
  } catch (error) {
    return next(error)
  }
}

module.exports = { listHolidays, createHoliday, deleteHoliday }
