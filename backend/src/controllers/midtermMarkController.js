const { UniqueConstraintError } = require('sequelize')
const { MidtermMark, Subject, User } = require('../models')
const { parseId } = require('./adminUtils')

function serializeMark(mark) {
  const marksObtained = Number(mark.marksObtained)
  const maxMarks = Number(mark.maxMarks)
  return {
    id: mark.id,
    student_id: mark.studentId,
    subject_id: mark.subjectId,
    exam_term: mark.examTerm,
    marks_obtained: marksObtained,
    max_marks: maxMarks,
    percentage: Number(((marksObtained / maxMarks) * 100).toFixed(2)),
    status: 'Recorded',
    updated_by: mark.updatedBy,
    created_at: mark.createdAt,
    updated_at: mark.updatedAt,
    student: mark.student
      ? {
          id: mark.student.id,
          name: mark.student.name,
          roll_number: mark.student.rollNumber,
          department_id: mark.student.departmentId,
          section: mark.student.section,
        }
      : undefined,
    subject: mark.subject
      ? { id: mark.subject.id, name: mark.subject.name, code: mark.subject.code }
      : undefined,
  }
}

function parseScore(value, field) {
  const text = typeof value === 'number' ? String(value) : value
  if (typeof text !== 'string' || !/^\d{1,4}(?:\.\d{1,2})?$/.test(text.trim())) {
    return { error: `${field} must be a non-negative number with at most two decimal places` }
  }
  return { value: Number(text) }
}

function parseMarkInput(body) {
  const studentId = parseId(body.student_id)
  const subjectId = parseId(body.subject_id)
  const examTerm = typeof body.exam_term === 'string' ? body.exam_term.trim() : ''
  if (!studentId || !subjectId || !examTerm || examTerm.length > 60) {
    return { error: 'student_id, subject_id, and exam_term (1-60 characters) are required' }
  }
  const marksObtained = parseScore(body.marks_obtained, 'marks_obtained')
  const maxMarks = parseScore(body.max_marks, 'max_marks')
  if (marksObtained.error) return marksObtained
  if (maxMarks.error) return maxMarks
  if (maxMarks.value <= 0) return { error: 'max_marks must be greater than zero' }
  if (marksObtained.value > maxMarks.value) {
    return { error: 'marks_obtained cannot exceed max_marks' }
  }
  return {
    values: {
      studentId,
      subjectId,
      examTerm,
      marksObtained: marksObtained.value,
      maxMarks: maxMarks.value,
    },
  }
}

async function findFacultySubject(subjectId, facultyId) {
  const subject = await Subject.findByPk(subjectId)
  if (!subject) return { error: 'Subject not found', status: 404 }
  if (subject.facultyId !== facultyId) {
    return { error: 'You are not assigned to this subject', status: 403 }
  }
  return { subject }
}

function markIncludes(studentWhere = null) {
  return [
    {
      model: User,
      as: 'student',
      attributes: ['id', 'name', 'rollNumber', 'departmentId', 'section'],
      ...(studentWhere ? { where: studentWhere, required: true } : {}),
    },
    { model: Subject, as: 'subject', attributes: ['id', 'name', 'code', 'departmentId'] },
  ]
}

async function getMyMarks(req, res, next) {
  try {
    const marks = await MidtermMark.findAll({
      where: { studentId: req.user.id },
      include: markIncludes(),
      order: [['examTerm', 'ASC'], [{ model: Subject, as: 'subject' }, 'name', 'ASC']],
    })
    return res.json(marks.map(serializeMark))
  } catch (error) {
    return next(error)
  }
}

async function getLinkedStudentMarks(req, res, next) {
  const studentId = parseId(req.params.studentId)
  if (!studentId) return res.status(400).json({ error: 'Invalid student id' })
  if (req.user.parent_of_student_id !== studentId) {
    return res.status(403).json({ error: 'Parents may only access their linked child' })
  }

  try {
    const student = await User.findByPk(studentId, {
      attributes: ['id', 'role', 'isActive'],
    })
    if (!student || student.role !== 'student' || !student.isActive) {
      return res.status(403).json({ error: 'A linked active student is required' })
    }
    const marks = await MidtermMark.findAll({
      where: { studentId },
      include: markIncludes(),
      order: [['examTerm', 'ASC'], [{ model: Subject, as: 'subject' }, 'name', 'ASC']],
    })
    return res.json(marks.map(serializeMark))
  } catch (error) {
    return next(error)
  }
}

async function listDepartmentMarks(req, res, next) {
  const where = {}
  const studentWhere = { role: 'student' }
  if (req.user.role === 'mentor') {
    studentWhere.departmentId = req.user.department_id
  } else if (req.query.department_id !== undefined) {
    const departmentId = parseId(req.query.department_id)
    if (!departmentId) return res.status(400).json({ error: 'department_id must be a positive integer' })
    studentWhere.departmentId = departmentId
  }
  if (req.query.subject_id !== undefined) {
    const subjectId = parseId(req.query.subject_id)
    if (!subjectId) return res.status(400).json({ error: 'subject_id must be a positive integer' })
    where.subjectId = subjectId
  }
  if (req.query.exam_term !== undefined) {
    if (typeof req.query.exam_term !== 'string' || !req.query.exam_term.trim()) {
      return res.status(400).json({ error: 'exam_term must be a non-empty string' })
    }
    where.examTerm = req.query.exam_term.trim()
  }

  try {
    const marks = await MidtermMark.findAll({
      where,
      include: markIncludes(studentWhere),
      order: [['examTerm', 'ASC'], ['studentId', 'ASC']],
    })
    return res.json(marks.map(serializeMark))
  } catch (error) {
    return next(error)
  }
}

async function listFacultySubjectStudents(req, res, next) {
  const subjectId = parseId(req.params.subjectId)
  if (!subjectId) return res.status(400).json({ error: 'Invalid subject id' })

  try {
    const result = await findFacultySubject(subjectId, req.user.id)
    if (!result.subject) return res.status(result.status).json({ error: result.error })
    const students = await User.findAll({
      where: {
        role: 'student',
        isActive: true,
        departmentId: result.subject.departmentId,
      },
      attributes: ['id', 'name', 'rollNumber', 'section'],
      order: [['rollNumber', 'ASC']],
    })
    return res.json(students.map((student) => ({
      id: student.id,
      name: student.name,
      roll_number: student.rollNumber,
      section: student.section,
    })))
  } catch (error) {
    return next(error)
  }
}

async function listFacultySubjectMarks(req, res, next) {
  const subjectId = parseId(req.params.subjectId)
  if (!subjectId) return res.status(400).json({ error: 'Invalid subject id' })

  try {
    const result = await findFacultySubject(subjectId, req.user.id)
    if (!result.subject) return res.status(result.status).json({ error: result.error })
    const where = { subjectId }
    if (req.query.exam_term !== undefined) {
      if (typeof req.query.exam_term !== 'string' || !req.query.exam_term.trim()) {
        return res.status(400).json({ error: 'exam_term must be a non-empty string' })
      }
      where.examTerm = req.query.exam_term.trim()
    }
    const marks = await MidtermMark.findAll({
      where,
      include: markIncludes({ role: 'student', departmentId: result.subject.departmentId }),
      order: [['examTerm', 'ASC'], ['studentId', 'ASC']],
    })
    return res.json(marks.map(serializeMark))
  } catch (error) {
    return next(error)
  }
}

async function saveMark(req, res, next) {
  const parsed = parseMarkInput(req.body || {})
  if (parsed.error) return res.status(400).json({ error: parsed.error })

  try {
    const { values } = parsed
    const result = await findFacultySubject(values.subjectId, req.user.id)
    if (!result.subject) return res.status(result.status).json({ error: result.error })
    const student = await User.findOne({
      where: {
        id: values.studentId,
        role: 'student',
        isActive: true,
        departmentId: result.subject.departmentId,
      },
      attributes: ['id'],
    })
    if (!student) {
      return res.status(400).json({ error: 'student_id must identify an active student in this subject department' })
    }

    const [mark, created] = await MidtermMark.findOrCreate({
      where: {
        studentId: values.studentId,
        subjectId: values.subjectId,
        examTerm: values.examTerm,
      },
      defaults: { ...values, updatedBy: req.user.id },
    })
    if (!created) await mark.update({ ...values, updatedBy: req.user.id })
    const saved = await MidtermMark.findByPk(mark.id, { include: markIncludes() })
    return res.status(created ? 201 : 200).json(serializeMark(saved))
  } catch (error) {
    if (error instanceof UniqueConstraintError) {
      return res.status(409).json({ error: 'A mark for this student, subject, and exam term already exists' })
    }
    return next(error)
  }
}

async function updateMark(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid mark id' })

  try {
    const mark = await MidtermMark.findByPk(id)
    if (!mark) return res.status(404).json({ error: 'Midterm mark not found' })
    const result = await findFacultySubject(mark.subjectId, req.user.id)
    if (!result.subject) return res.status(result.status).json({ error: result.error })

    const marksObtained = parseScore(
      req.body?.marks_obtained === undefined ? mark.marksObtained : req.body.marks_obtained,
      'marks_obtained',
    )
    const maxMarks = parseScore(
      req.body?.max_marks === undefined ? mark.maxMarks : req.body.max_marks,
      'max_marks',
    )
    if (marksObtained.error) return res.status(400).json({ error: marksObtained.error })
    if (maxMarks.error) return res.status(400).json({ error: maxMarks.error })
    if (maxMarks.value <= 0) return res.status(400).json({ error: 'max_marks must be greater than zero' })
    if (marksObtained.value > maxMarks.value) {
      return res.status(400).json({ error: 'marks_obtained cannot exceed max_marks' })
    }

    await mark.update({
      marksObtained: marksObtained.value,
      maxMarks: maxMarks.value,
      updatedBy: req.user.id,
    })
    const updated = await MidtermMark.findByPk(mark.id, { include: markIncludes() })
    return res.json(serializeMark(updated))
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  getMyMarks,
  getLinkedStudentMarks,
  listDepartmentMarks,
  listFacultySubjectStudents,
  listFacultySubjectMarks,
  saveMark,
  updateMark,
}
