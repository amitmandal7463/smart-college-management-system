const validRoles = new Set(['admin', 'faculty', 'mentor', 'student', 'parent'])

function authorizeRoles(...allowedRoles) {
  if (allowedRoles.some((role) => !validRoles.has(role))) {
    throw new TypeError('authorizeRoles received an unsupported role')
  }

  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' })
    }

    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({ error: 'Forbidden' })
    }

    return next()
  }
}

module.exports = { authorizeRoles }
