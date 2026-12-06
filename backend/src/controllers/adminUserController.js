const bcrypt = require('bcryptjs')
const { Op } = require('sequelize')
const { Department, User } = require('../models')
const { parseId, sendConstraintError } = require('./adminUtils')

const validRoles = new Set(['admin', 'faculty', 'mentor', 'student', 'parent'])
const userAttributes = [
  'id',
  'name',
  'email',
  'phone',
  'role',
  'rollNumber',
  'departmentId',
  'section',
  'parentOfStudentId',
  'isActive',
  'createdAt',
  'updatedAt',
]

function serializeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    role: user.role,
    roll_number: user.rollNumber,
    department_id: user.departmentId,
    section: user.section,
    parent_of_student_id: user.parentOfStudentId,
    is_active: user.isActive,
    created_at: user.createdAt,
    updated_at: user.updatedAt,
  }
}

function optionalString(value, field, maxLength) {
  if (value === undefined || value === null || value === '') return { value: null }
  if (typeof value !== 'string' || value.trim().length > maxLength) {
    return { error: `${field} must be a string of at most ${maxLength} characters` }
  }
  return { value: value.trim() || null }
}

function optionalId(value, field) {
  if (value === undefined || value === null || value === '') return { value: null }
  const id = parseId(value)
  return id ? { value: id } : { error: `${field} must be a positive integer` }
}

function parseUserFields(body, current = null) {
  const nameInput = body.name === undefined ? current?.name : body.name
  const emailInput = body.email === undefined ? current?.email : body.email
  const role = body.role === undefined ? current?.role : body.role
  if (typeof nameInput !== 'string' || !nameInput.trim()) {
    return { error: 'Name is required' }
  }
  if (typeof emailInput !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.trim())) {
    return { error: 'A valid email is required' }
  }
  if (!validRoles.has(role)) return { error: 'A valid role is required' }

  const phone = optionalString(body.phone === undefined ? current?.phone : body.phone, 'Phone', 30)
  const section = optionalString(body.section === undefined ? current?.section : body.section, 'Section', 20)
  const rollNumber = optionalString(
    body.roll_number === undefined ? current?.rollNumber : body.roll_number,
    'roll_number',
    30,
  )
  const departmentId = optionalId(
    body.department_id === undefined ? current?.departmentId : body.department_id,
    'department_id',
  )
  const parentOfStudentId = optionalId(
    body.parent_of_student_id === undefined
      ? current?.parentOfStudentId
      : body.parent_of_student_id,
    'parent_of_student_id',
  )
  const fieldError = [phone, section, rollNumber, departmentId, parentOfStudentId]
    .find((field) => field.error)
  if (fieldError) return { error: fieldError.error }

  if (role === 'student' && !rollNumber.value) {
    return { error: 'roll_number is required for student users' }
  }
  if (role !== 'student' && rollNumber.value) {
    return { error: 'roll_number can only be set for student users' }
  }
  if (role === 'parent' && !parentOfStudentId.value) {
    return { error: 'parent_of_student_id is required for parent users' }
  }
  if (role !== 'parent' && parentOfStudentId.value) {
    return { error: 'parent_of_student_id can only be set for parent users' }
  }

  let isActive = current ? current.isActive : true
  if (body.is_active !== undefined) {
    if (typeof body.is_active !== 'boolean') {
      return { error: 'is_active must be a boolean' }
    }
    isActive = body.is_active
  }

  return {
    values: {
      name: nameInput.trim(),
      email: emailInput.trim().toLowerCase(),
      phone: phone.value,
      role,
      rollNumber: role === 'student' ? rollNumber.value : null,
      departmentId: departmentId.value,
      section: section.value,
      parentOfStudentId: role === 'parent' ? parentOfStudentId.value : null,
      isActive,
    },
  }
}

async function validateRelations(values, res) {
  if (values.departmentId) {
    const department = await Department.findByPk(values.departmentId)
    if (!department) {
      res.status(400).json({ error: 'department_id does not identify an existing department' })
      return false
    }
  }

  if (values.parentOfStudentId) {
    const student = await User.findByPk(values.parentOfStudentId, {
      attributes: ['id', 'role', 'isActive'],
    })
    if (!student || student.role !== 'student' || !student.isActive) {
      res.status(400).json({ error: 'parent_of_student_id must identify an active student' })
      return false
    }
  }

  return true
}

async function hasDuplicateUser(values, excludeId = null) {
  return User.findOne({
    where: {
      [Op.or]: [
        { email: values.email },
        ...(values.rollNumber ? [{ rollNumber: values.rollNumber }] : []),
      ],
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    },
  })
}

async function protectLastAdmin(user, values, res) {
  if (
    user.role === 'admin' &&
    user.isActive &&
    (values.role !== 'admin' || !values.isActive)
  ) {
    const activeAdmins = await User.count({
      where: { role: 'admin', isActive: true, id: { [Op.ne]: user.id } },
    })
    if (activeAdmins === 0) {
      res.status(409).json({ error: 'The last active admin cannot be deactivated or demoted' })
      return false
    }
  }
  return true
}

async function listUsers(req, res, next) {
  try {
    const users = await User.findAll({
      attributes: userAttributes,
      order: [['name', 'ASC']],
    })
    return res.json(users.map(serializeUser))
  } catch (error) {
    return next(error)
  }
}

async function createUser(req, res, next) {
  try {
    const { values, error } = parseUserFields(req.body || {})
    if (error) return res.status(400).json({ error })

    const password = req.body.password
    if (typeof password !== 'string' || password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters' })
    }
    if (!(await validateRelations(values, res))) return
    if (await hasDuplicateUser(values)) {
      return res.status(409).json({ error: 'Email or roll_number already exists' })
    }

    const user = await User.create({
      ...values,
      passwordHash: await bcrypt.hash(password, 12),
    })
    return res.status(201).json(serializeUser(user))
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

async function updateUser(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid user id' })

  try {
    const user = await User.findByPk(id)
    if (!user) return res.status(404).json({ error: 'User not found' })

    const { values, error } = parseUserFields(req.body || {}, user)
    if (error) return res.status(400).json({ error })

    if (req.body.password !== undefined && req.body.password !== '') {
      if (typeof req.body.password !== 'string' || req.body.password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters' })
      }
    }
    if (!(await validateRelations(values, res))) return
    if (await hasDuplicateUser(values, id)) {
      return res.status(409).json({ error: 'Email or roll_number already exists' })
    }

    if (user.id === req.user.id && !values.isActive) {
      return res.status(409).json({ error: 'You cannot deactivate your own account' })
    }
    if (!(await protectLastAdmin(user, values, res))) return

    const updates = { ...values }
    if (req.body.password) {
      updates.passwordHash = await bcrypt.hash(req.body.password, 12)
    }
    await user.update(updates)
    return res.json(serializeUser(user))
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

async function deactivateUser(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid user id' })

  try {
    const user = await User.findByPk(id)
    if (!user) return res.status(404).json({ error: 'User not found' })
    if (user.id === req.user.id) {
      return res.status(409).json({ error: 'You cannot deactivate your own account' })
    }
    if (user.role === 'admin' && user.isActive) {
      const activeAdmins = await User.count({
        where: { role: 'admin', isActive: true, id: { [Op.ne]: user.id } },
      })
      if (activeAdmins === 0) {
        return res.status(409).json({ error: 'The last active admin cannot be deactivated' })
      }
    }

    await user.update({ isActive: false })
    return res.json({ message: 'User deactivated', user: serializeUser(user) })
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

module.exports = { listUsers, createUser, updateUser, deactivateUser }
