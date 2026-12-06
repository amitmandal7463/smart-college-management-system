const { Op } = require('sequelize')
const {
  CompulsoryWork,
  Department,
  Holiday,
  Notice,
  Subject,
  User,
} = require('../models')
const { parseId, sendConstraintError } = require('./adminUtils')

function readDepartmentFields(body, current = null) {
  const name = body.name === undefined ? current?.name : body.name
  const code = body.code === undefined ? current?.code : body.code
  if (typeof name !== 'string' || !name.trim()) {
    return { error: 'Department name is required' }
  }
  if (typeof code !== 'string' || !code.trim()) {
    return { error: 'Department code is required' }
  }

  return { values: { name: name.trim(), code: code.trim().toUpperCase() } }
}

async function findDuplicate(values, excludeId = null) {
  return Department.findOne({
    where: {
      [Op.or]: [{ name: values.name }, { code: values.code }],
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    },
  })
}

async function listDepartments(req, res, next) {
  try {
    const departments = await Department.findAll({ order: [['name', 'ASC']] })
    return res.json(departments)
  } catch (error) {
    return next(error)
  }
}

async function createDepartment(req, res, next) {
  try {
    const { values, error } = readDepartmentFields(req.body || {})
    if (error) return res.status(400).json({ error })
    if (await findDuplicate(values)) {
      return res.status(409).json({ error: 'Department name or code already exists' })
    }

    const department = await Department.create(values)
    return res.status(201).json(department)
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

async function updateDepartment(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid department id' })

  try {
    const department = await Department.findByPk(id)
    if (!department) return res.status(404).json({ error: 'Department not found' })

    const { values, error } = readDepartmentFields(req.body || {}, department)
    if (error) return res.status(400).json({ error })
    if (await findDuplicate(values, id)) {
      return res.status(409).json({ error: 'Department name or code already exists' })
    }

    await department.update(values)
    return res.json(department)
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

async function deleteDepartment(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid department id' })

  try {
    const department = await Department.findByPk(id)
    if (!department) return res.status(404).json({ error: 'Department not found' })

    const dependencies = await Promise.all([
      User.count({ where: { departmentId: id } }),
      Subject.count({ where: { departmentId: id } }),
      Notice.count({ where: { departmentId: id } }),
      CompulsoryWork.count({ where: { departmentId: id } }),
      Holiday.count({ where: { departmentId: id } }),
    ])
    if (dependencies.some((count) => count > 0)) {
      return res.status(409).json({
        error: 'Department cannot be deleted while users, subjects, notices, works, or holidays depend on it',
      })
    }

    await department.destroy()
    return res.json({ message: 'Department deleted' })
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

module.exports = {
  listDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
}
