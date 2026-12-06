const { Op } = require('sequelize')
const {
  AbsentAppeal,
  AttendanceRecord,
  Department,
  MidtermExamSheet,
  MidtermMark,
  Subject,
  User,
} = require('../models')
const { parseId, sendConstraintError } = require('./adminUtils')

const subjectIncludes = [
  { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
  { model: User, as: 'faculty', attributes: ['id', 'name', 'email'] },
]

function serializeSubject(subject) {
  return {
    id: subject.id,
    name: subject.name,
    code: subject.code,
    department_id: subject.departmentId,
    faculty_id: subject.facultyId,
    department: subject.department,
    faculty: subject.faculty,
    created_at: subject.createdAt,
    updated_at: subject.updatedAt,
  }
}

function readSubjectFields(body, current = null) {
  const name = body.name === undefined ? current?.name : body.name
  const code = body.code === undefined ? current?.code : body.code
  const departmentId = body.department_id === undefined
    ? current?.departmentId
    : parseId(body.department_id)
  const facultyId = body.faculty_id === undefined
    ? current?.facultyId
    : parseId(body.faculty_id)

  if (typeof name !== 'string' || !name.trim()) {
    return { error: 'Subject name is required' }
  }
  if (typeof code !== 'string' || !code.trim()) {
    return { error: 'Subject code is required' }
  }
  if (!departmentId) return { error: 'A valid department_id is required' }
  if (!facultyId) return { error: 'A valid faculty_id is required' }

  return {
    values: {
      name: name.trim(),
      code: code.trim().toUpperCase(),
      departmentId,
      facultyId,
    },
  }
}

async function validateRelations(values, res) {
  const [department, faculty] = await Promise.all([
    Department.findByPk(values.departmentId),
    User.findByPk(values.facultyId, { attributes: ['id', 'role', 'isActive'] }),
  ])
  if (!department) {
    res.status(400).json({ error: 'department_id does not identify an existing department' })
    return false
  }
  if (!faculty || faculty.role !== 'faculty' || !faculty.isActive) {
    res.status(400).json({ error: 'faculty_id must identify an active faculty user' })
    return false
  }
  return true
}

async function findDuplicate(values, excludeId = null) {
  return Subject.findOne({
    where: {
      [Op.or]: [
        { code: values.code },
        { name: values.name, departmentId: values.departmentId },
      ],
      ...(excludeId ? { id: { [Op.ne]: excludeId } } : {}),
    },
  })
}

async function listSubjects(req, res, next) {
  try {
    const subjects = await Subject.findAll({
      include: subjectIncludes,
      order: [['name', 'ASC']],
    })
    return res.json(subjects.map(serializeSubject))
  } catch (error) {
    return next(error)
  }
}

async function createSubject(req, res, next) {
  try {
    const { values, error } = readSubjectFields(req.body || {})
    if (error) return res.status(400).json({ error })
    if (!(await validateRelations(values, res))) return
    if (await findDuplicate(values)) {
      return res.status(409).json({ error: 'Subject code or name already exists in this department' })
    }

    const subject = await Subject.create(values)
    const created = await Subject.findByPk(subject.id, { include: subjectIncludes })
    return res.status(201).json(serializeSubject(created))
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

async function updateSubject(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid subject id' })

  try {
    const subject = await Subject.findByPk(id)
    if (!subject) return res.status(404).json({ error: 'Subject not found' })

    const { values, error } = readSubjectFields(req.body || {}, subject)
    if (error) return res.status(400).json({ error })
    if (!(await validateRelations(values, res))) return
    if (await findDuplicate(values, id)) {
      return res.status(409).json({ error: 'Subject code or name already exists in this department' })
    }

    await subject.update(values)
    const updated = await Subject.findByPk(subject.id, { include: subjectIncludes })
    return res.json(serializeSubject(updated))
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

async function deleteSubject(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid subject id' })

  try {
    const subject = await Subject.findByPk(id)
    if (!subject) return res.status(404).json({ error: 'Subject not found' })

    const dependencies = await Promise.all([
      MidtermMark.count({ where: { subjectId: id } }),
      MidtermExamSheet.count({ where: { subjectId: id } }),
      AttendanceRecord.count({ where: { subjectId: id } }),
      AbsentAppeal.count({ where: { subjectId: id } }),
    ])
    if (dependencies.some((count) => count > 0)) {
      return res.status(409).json({
        error: 'Subject cannot be deleted while marks, exam sheets, attendance, or appeals depend on it',
      })
    }

    await subject.destroy()
    return res.json({ message: 'Subject deleted' })
  } catch (error) {
    return sendConstraintError(error, res) || next(error)
  }
}

module.exports = {
  listSubjects,
  createSubject,
  updateSubject,
  deleteSubject,
}
