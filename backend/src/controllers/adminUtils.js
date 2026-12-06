const {
  ForeignKeyConstraintError,
  UniqueConstraintError,
} = require('sequelize')

function parseId(value) {
  const id = Number(value)
  return Number.isSafeInteger(id) && id > 0 ? id : null
}

function sendConstraintError(error, res) {
  if (error instanceof UniqueConstraintError) {
    const field = error.errors?.[0]?.path
    const labels = {
      code: 'Code',
      email: 'Email',
      roll_number: 'Roll number',
      rollNumber: 'Roll number',
      name: 'Name',
    }
    return res.status(409).json({
      error: `${labels[field] || 'A unique value'} is already in use`,
    })
  }

  if (error instanceof ForeignKeyConstraintError) {
    return res.status(409).json({
      error: 'This record has dependent records and cannot be deleted',
    })
  }

  return null
}

module.exports = { parseId, sendConstraintError }
