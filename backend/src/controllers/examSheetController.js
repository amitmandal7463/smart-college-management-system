const { Op, UniqueConstraintError } = require('sequelize')
const { MidtermExamSheet, Subject, User } = require('../models')
const { parseId } = require('./adminUtils')
const {
  removeStoredFile,
  storeAttachment,
  storedFilePath,
} = require('../services/fileStorageService')

const validExamStatuses = new Set(['Present', 'Absent'])

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function serializeSheet(sheet) {
  return {
    id: sheet.id,
    exam_term: sheet.examTerm,
    exam_date: sheet.examDate,
    student_id: sheet.studentId,
    subject_id: sheet.subjectId,
    exam_status: sheet.examStatus,
    overall_attendance_pct: Number(sheet.overallAttendancePct),
    attachment_url: sheet.attachmentUrl ? `/exam-sheets/${sheet.id}/download` : null,
    uploaded_by: sheet.uploadedBy,
    created_at: sheet.createdAt,
    updated_at: sheet.updatedAt,
    student: sheet.student
      ? {
          id: sheet.student.id,
          name: sheet.student.name,
          roll_number: sheet.student.rollNumber,
          department_id: sheet.student.departmentId,
          section: sheet.student.section,
        }
      : undefined,
    subject: sheet.subject
      ? { id: sheet.subject.id, name: sheet.subject.name, code: sheet.subject.code }
      : undefined,
  }
}

function sheetIncludes() {
  return [
    { model: User, as: 'student', attributes: ['id', 'name', 'rollNumber', 'departmentId', 'section'] },
    { model: Subject, as: 'subject', attributes: ['id', 'name', 'code', 'departmentId', 'facultyId'] },
  ]
}

async function linkedStudent(req) {
  const studentId = req.user.role === 'parent' ? req.user.parent_of_student_id : req.user.id
  if (!studentId) return null
  const student = await User.findByPk(studentId, {
    attributes: ['id', 'role', 'isActive', 'departmentId'],
  })
  return student?.role === 'student' && student.isActive ? student : null
}

async function canReadSheet(user, sheet) {
  if (user.role === 'admin') return true
  if (user.role === 'student') return sheet.studentId === user.id
  if (user.role === 'parent') {
    if (sheet.studentId !== user.parent_of_student_id) return false
    const student = await User.findByPk(sheet.studentId, {
      attributes: ['role', 'isActive'],
    })
    return student?.role === 'student' && student.isActive
  }
  if (user.role === 'faculty') {
    const subject = await Subject.findByPk(sheet.subjectId, { attributes: ['facultyId'] })
    return subject?.facultyId === user.id
  }
  if (user.role === 'mentor') {
    const student = await User.findByPk(sheet.studentId, { attributes: ['departmentId'] })
    return student?.departmentId === user.department_id
  }
  return false
}

async function getSheetWhere(user) {
  if (user.role === 'admin') return {}
  if (user.role === 'student') return { studentId: user.id }
  if (user.role === 'parent') {
    const student = await linkedStudent({ user: { ...user, role: 'parent' } })
    return student ? { studentId: student.id } : null
  }
  if (user.role === 'mentor') {
    const students = await User.findAll({
      where: { role: 'student', isActive: true, departmentId: user.department_id },
      attributes: ['id'],
    })
    return { studentId: { [Op.in]: students.map((student) => student.id) } }
  }
  if (user.role === 'faculty') {
    const subjects = await Subject.findAll({
      where: { facultyId: user.id },
      attributes: ['id'],
    })
    return { subjectId: { [Op.in]: subjects.map((subject) => subject.id) } }
  }
  return null
}

async function listSheets(req, res, next) {
  try {
    const where = await getSheetWhere(req.user)
    if (!where) return res.status(403).json({ error: 'A linked active student is required' })
    if (req.query.subject_id !== undefined) {
      const subjectId = parseId(req.query.subject_id)
      if (!subjectId) return res.status(400).json({ error: 'subject_id must be a positive integer' })
      if (req.user.role === 'faculty') {
        const subject = await Subject.findOne({ where: { id: subjectId, facultyId: req.user.id } })
        if (!subject) return res.status(403).json({ error: 'This subject is outside your scope' })
      }
      where.subjectId = subjectId
    }
    if (req.query.exam_term !== undefined) {
      if (
        typeof req.query.exam_term !== 'string' ||
        !req.query.exam_term.trim() ||
        req.query.exam_term.trim().length > 60
      ) {
        return res.status(400).json({ error: 'exam_term must contain 1-60 characters' })
      }
      where.examTerm = req.query.exam_term.trim()
    }
    const sheets = await MidtermExamSheet.findAll({
      where,
      include: sheetIncludes(),
      order: [['examDate', 'DESC'], ['examTerm', 'ASC']],
    })
    return res.json(sheets.map(serializeSheet))
  } catch (error) {
    return next(error)
  }
}

async function listParentSheets(req, res, next) {
  const studentId = parseId(req.params.studentId)
  if (!studentId) return res.status(400).json({ error: 'Invalid student id' })
  if (req.user.parent_of_student_id !== studentId) {
    return res.status(403).json({ error: 'Parents may only access their linked child' })
  }
  try {
    const student = await linkedStudent(req)
    if (!student || student.id !== studentId) {
      return res.status(403).json({ error: 'A linked active student is required' })
    }
    const sheets = await MidtermExamSheet.findAll({
      where: { studentId },
      include: sheetIncludes(),
      order: [['examDate', 'DESC'], ['examTerm', 'ASC']],
    })
    return res.json(sheets.map(serializeSheet))
  } catch (error) {
    return next(error)
  }
}

function validateSheetBody(body) {
  const studentId = parseId(body.student_id)
  const subjectId = parseId(body.subject_id)
  const examTerm = typeof body.exam_term === 'string' ? body.exam_term.trim() : ''
  const examDate = body.exam_date
  const examStatus = body.exam_status
  const attendanceText = typeof body.overall_attendance_pct === 'number'
    ? String(body.overall_attendance_pct)
    : body.overall_attendance_pct
  if (!studentId || !subjectId || !examTerm || examTerm.length > 60) {
    return { error: 'student_id, subject_id, and exam_term (1-60 characters) are required' }
  }
  if (!isDateOnly(examDate)) return { error: 'exam_date must be a valid YYYY-MM-DD date' }
  if (!validExamStatuses.has(examStatus)) {
    return { error: 'exam_status must be Present or Absent' }
  }
  if (
    typeof attendanceText !== 'string' ||
    !/^(?:\d{1,3})(?:\.\d{1,2})?$/.test(attendanceText.trim()) ||
    Number(attendanceText) > 100
  ) {
    return { error: 'overall_attendance_pct must be between 0 and 100' }
  }
  return {
    values: {
      studentId,
      subjectId,
      examTerm,
      examDate,
      examStatus,
      overallAttendancePct: Number(attendanceText),
    },
  }
}

async function uploadSheet(req, res, next) {
  const parsed = validateSheetBody(req.body || {})
  if (parsed.error) return res.status(400).json({ error: parsed.error })
  if (!req.file) return res.status(400).json({ error: 'An exam sheet attachment is required' })
  const { values } = parsed
  let storedFile

  try {
    const subject = await Subject.findByPk(values.subjectId)
    if (!subject) return res.status(400).json({ error: 'subject_id does not identify an existing subject' })
    if (req.user.role === 'faculty' && subject.facultyId !== req.user.id) {
      return res.status(403).json({ error: 'You are not assigned to this subject' })
    }
    const student = await User.findOne({
      where: {
        id: values.studentId,
        role: 'student',
        isActive: true,
        departmentId: subject.departmentId,
      },
      attributes: ['id'],
    })
    if (!student) {
      return res.status(400).json({ error: 'student_id must identify an active student in this subject department' })
    }

    const existing = await MidtermExamSheet.findOne({
      where: { examTerm: values.examTerm, studentId: values.studentId, subjectId: values.subjectId },
    })
    const previousFile = storedFilePath(existing?.attachmentUrl, 'exam-sheets')
    storedFile = await storeAttachment(req.file, 'exam-sheets')
    if (existing) {
      await existing.update({
        ...values,
        attachmentUrl: storedFile.url,
        uploadedBy: req.user.id,
      })
    } else {
      await MidtermExamSheet.create({
        ...values,
        attachmentUrl: storedFile.url,
        uploadedBy: req.user.id,
      })
    }
    storedFile = null
    const saved = await MidtermExamSheet.findOne({
      where: { examTerm: values.examTerm, studentId: values.studentId, subjectId: values.subjectId },
      include: sheetIncludes(),
    })
    if (previousFile) {
      try {
        await removeStoredFile(previousFile)
      } catch (cleanupError) {
        console.error('Failed to remove replaced exam sheet attachment:', cleanupError)
      }
    }
    return res.status(existing ? 200 : 201).json(serializeSheet(saved))
  } catch (error) {
    if (storedFile) {
      try {
        await removeStoredFile(storedFile.filepath)
      } catch (cleanupError) {
        console.error('Failed to clean up exam sheet attachment:', cleanupError)
      }
    }
    if (error instanceof UniqueConstraintError) {
      return res.status(409).json({ error: 'An exam sheet for this student, subject, and term already exists' })
    }
    return next(error)
  }
}

async function deleteSheet(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid exam sheet id' })
  try {
    const sheet = await MidtermExamSheet.findByPk(id)
    if (!sheet) return res.status(404).json({ error: 'Exam sheet not found' })
    if (!(await canReadSheet(req.user, sheet)) || ['student', 'parent', 'mentor'].includes(req.user.role)) {
      return res.status(403).json({ error: 'You may only delete exam sheets for your assigned subjects' })
    }
    const filepath = storedFilePath(sheet.attachmentUrl, 'exam-sheets')
    await sheet.destroy()
    if (filepath) await removeStoredFile(filepath)
    return res.json({ message: 'Exam sheet deleted' })
  } catch (error) {
    return next(error)
  }
}

async function downloadSheet(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid exam sheet id' })
  try {
    const sheet = await MidtermExamSheet.findByPk(id)
    if (!sheet) return res.status(404).json({ error: 'Exam sheet not found' })
    if (!(await canReadSheet(req.user, sheet))) {
      return res.status(403).json({ error: 'This exam sheet is outside your scope' })
    }
    if (!sheet.attachmentUrl) return res.status(404).json({ error: 'Exam sheet has no attachment' })
    const filepath = storedFilePath(sheet.attachmentUrl, 'exam-sheets')
    res.set('Cache-Control', 'private, no-store')
    return res.sendFile(filepath, (error) => {
      if (error && !res.headersSent) {
        if (error.code === 'ENOENT') return res.status(404).json({ error: 'Exam sheet attachment not found' })
        return next(error)
      }
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = { listSheets, listParentSheets, uploadSheet, deleteSheet, downloadSheet }
