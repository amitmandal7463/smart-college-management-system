const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const { User } = require('../models')

const officialCollegeName = 'Lakshmi Narain College of Technology Excellence (LNCTE), Bhopal'
const enrollmentPattern = /^[0-9]{4}[A-Z]{2}[0-9]{6}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const strongPasswordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/

function serializeUser(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    department_id: user.departmentId,
    parent_of_student_id: user.parentOfStudentId,
    roll_number: user.rollNumber,
    college_name: user.collegeName,
    avatar_url: user.avatarUrl ? `/api/auth/avatar/${user.id}` : null,
  }
}

function validateStrongPassword(password) {
  return typeof password === 'string' && strongPasswordPattern.test(password)
}

async function login(req, res, next) {
  try {
    const body = req.body || {}
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const enrollmentInput = body.enrollment_number ?? body.roll_number ?? body.identifier
    const rollNumber = typeof enrollmentInput === 'string'
      ? enrollmentInput.trim().toUpperCase()
      : ''
    const enrollmentLogin = Boolean(rollNumber && enrollmentPattern.test(rollNumber))
    const password = body.password

    if (!email && !rollNumber) {
      return res.status(400).json({ error: 'Provide an email or enrollment number' })
    }
    if (rollNumber && !enrollmentPattern.test(rollNumber) && !email) {
      return res.status(400).json({ error: 'Enter a valid enrollment number (e.g. 0176CS241001)' })
    }
    if (email && !emailPattern.test(email)) {
      return res.status(400).json({ error: 'Enter a valid email address' })
    }
    if (rollNumber && !enrollmentPattern.test(rollNumber)) {
      return res.status(400).json({ error: 'Enter a valid enrollment number (e.g. 0176CS241001)' })
    }
    if (typeof password !== 'string' || password.length === 0) {
      return res.status(400).json({ error: 'Password is required' })
    }

    const user = enrollmentLogin
      ? await User.findOne({ where: { role: 'student', rollNumber, isActive: true } })
      : await User.findOne({ where: { email } })

    if (!user && enrollmentLogin) {
      return res.status(404).json({ error: 'Enrollment number not found in LNCTE database.' })
    }
    if (!user || !user.isActive || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'Invalid credentials' })
    }

    if (enrollmentLogin && email && email !== user.email) {
      const emailOwner = await User.findOne({ where: { email } })
      if (emailOwner && emailOwner.id !== user.id) {
        return res.status(409).json({ error: 'This email address is already associated with another account.' })
      }

      try {
        await user.update({ email })
      } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
          return res.status(409).json({ error: 'This email address is already associated with another account.' })
        }
        throw error
      }
    }

    const secret = process.env.JWT_SECRET
    if (!secret) {
      return next(new Error('JWT_SECRET is not configured'))
    }

    const token = jwt.sign(
      { sub: String(user.id) },
      secret,
      { expiresIn: process.env.JWT_EXPIRES_IN || '1d' },
    )

    return res.status(200).json({ token, user: serializeUser(user) })
  } catch (error) {
    return next(error)
  }
}

async function activateAccount(req, res, next) {
  const body = req.body || {}
  const role = body.role
  const collegeName = typeof body.college_name === 'string' ? body.college_name.trim() : ''
  const rollNumber = typeof body.roll_number === 'string'
    ? body.roll_number.trim().toUpperCase()
    : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = body.password
  const confirmPassword = body.confirm_password

  if (!['student', 'parent'].includes(role)) {
    return res.status(400).json({ error: 'Account activation is available for students and parents only' })
  }
  if (!collegeName || collegeName.toLocaleLowerCase() !== officialCollegeName.toLocaleLowerCase()) {
    return res.status(400).json({ error: 'College name does not match the official college name' })
  }
  if (!enrollmentPattern.test(rollNumber)) {
    return res.status(400).json({ error: 'Enter a valid enrollment number (e.g. 0176CS241001)' })
  }
  if (!emailPattern.test(email)) {
    return res.status(400).json({ error: 'Enter the registered email address in a valid format' })
  }
  if (!validateStrongPassword(password)) {
    return res.status(400).json({
      error: 'Password must be at least 8 characters and include uppercase, lowercase, a number, and a special character (@$!%*?&#)',
    })
  }
  if (password !== confirmPassword) {
    return res.status(400).json({ error: 'Password and confirmation do not match' })
  }

  try {
    const user = await User.findOne({
      where: {
        email,
        role,
        isActive: true,
        collegeName: officialCollegeName,
        ...(role === 'student' ? { rollNumber } : {}),
      },
    })
    if (!user) {
      return res.status(404).json({ error: 'Enrollment record not found. Contact College Admin.' })
    }

    if (role === 'parent') {
      const student = user.parentOfStudentId
        ? await User.findByPk(user.parentOfStudentId, {
            attributes: ['id', 'role', 'isActive', 'rollNumber'],
          })
        : null
      if (
        !student ||
        student.role !== 'student' ||
        !student.isActive ||
        student.rollNumber !== rollNumber
      ) {
        return res.status(404).json({ error: 'Enrollment record not found. Contact College Admin.' })
      }
    }

    await user.update({ passwordHash: await bcrypt.hash(password, 12) })
    return res.status(200).json({
      message: 'Account activated. You can now sign in with your new password.',
      user: serializeUser(user),
    })
  } catch (error) {
    return next(error)
  }
}

async function changePassword(req, res, next) {
  const body = req.body || {}
  const currentPassword = body.current_password
  const newPassword = body.new_password
  const confirmPassword = body.confirm_password

  if (typeof currentPassword !== 'string' || !currentPassword) {
    return res.status(400).json({ error: 'Current password is required' })
  }
  if (!validateStrongPassword(newPassword)) {
    return res.status(400).json({
      error: 'New password must be at least 8 characters and include uppercase, lowercase, a number, and a special character (@$!%*?&#)',
    })
  }
  if (newPassword !== confirmPassword) {
    return res.status(400).json({ error: 'New password and confirmation do not match' })
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({ error: 'New password must be different from the current password' })
  }

  try {
    const user = await User.findByPk(req.user.id)
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid or inactive user' })
    }
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(400).json({ error: 'Current password is incorrect' })
    }
    await user.update({ passwordHash: await bcrypt.hash(newPassword, 12) })
    return res.json({
      message: 'Password changed successfully',
      user: serializeUser(user),
    })
  } catch (error) {
    return next(error)
  }
}

async function getMe(req, res, next) {
  try {
    let linkedStudent = null

    if (req.user.role === 'parent' && req.user.parent_of_student_id) {
      const student = await User.findByPk(req.user.parent_of_student_id, {
        attributes: ['id', 'name', 'email', 'rollNumber', 'departmentId', 'section'],
      })

      if (student) {
        linkedStudent = {
          id: student.id,
          name: student.name,
          email: student.email,
          roll_number: student.rollNumber,
          department_id: student.departmentId,
          section: student.section,
        }
      }
    }

    return res.status(200).json({ user: req.user, linked_student: linkedStudent })
  } catch (error) {
    return next(error)
  }
}

module.exports = { login, activateAccount, changePassword, getMe }
