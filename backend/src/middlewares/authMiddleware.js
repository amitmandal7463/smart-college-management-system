const jwt = require('jsonwebtoken')
const { User } = require('../models')

async function authMiddleware(req, res, next) {
  const authorization = req.get('authorization')
  const match = authorization && authorization.match(/^Bearer\s+(\S+)$/i)

  if (!match) {
    return res.status(401).json({ error: 'Authentication required' })
  }

  const secret = process.env.JWT_SECRET
  if (!secret) {
    return next(new Error('JWT_SECRET is not configured'))
  }

  let payload
  try {
    payload = jwt.verify(match[1], secret)
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      return res.status(401).json({ error: 'Invalid or expired token' })
    }

    return next(error)
  }

  const userId = Number(payload.sub)
  if (!Number.isSafeInteger(userId) || userId < 1) {
    return res.status(401).json({ error: 'Invalid or expired token' })
  }

  const user = await User.findByPk(userId, {
    attributes: [
      'id',
      'role',
      'departmentId',
      'parentOfStudentId',
      'rollNumber',
      'section',
      'name',
      'email',
      'avatarUrl',
      'isActive',
    ],
  })

  if (!user || !user.isActive) {
    return res.status(401).json({ error: 'Invalid or inactive user' })
  }

  req.user = {
    id: user.id,
    role: user.role,
    department_id: user.departmentId,
    parent_of_student_id: user.parentOfStudentId,
    roll_number: user.rollNumber,
    section: user.section,
    name: user.name,
    email: user.email,
    avatar_url: user.avatarUrl ? `/api/auth/avatar/${user.id}` : null,
  }

  return next()
}

module.exports = authMiddleware
