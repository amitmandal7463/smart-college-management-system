const { randomUUID } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { Op, Transaction } = require('sequelize')
const {
  AbsentAppeal,
  AttendanceRecord,
  Department,
  Subject,
  User,
  sequelize,
} = require('../models')
const { parseId } = require('./adminUtils')
const {
  dispatchToStudentAndParentsSafely,
} = require('../services/notificationService')

const appealIncludes = [
  {
    model: User,
    as: 'student',
    attributes: ['id', 'name', 'email', 'rollNumber', 'departmentId', 'section'],
  },
  { model: Subject, as: 'subject', attributes: ['id', 'name', 'code'] },
  { model: User, as: 'teacher', attributes: ['id', 'name', 'email'] },
  { model: User, as: 'reviewer', attributes: ['id', 'name', 'role'] },
]

const appealStatuses = new Set(['Pending', 'Approved', 'Rejected'])
const pngSignature = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

function serializeAppeal(appeal) {
  return {
    id: appeal.id,
    student_id: appeal.studentId,
    subject_id: appeal.subjectId,
    teacher_id: appeal.teacherId,
    absent_date: appeal.absentDate,
    reason: appeal.reason,
    screenshot_url: appeal.screenshotUrl,
    status: appeal.status,
    reviewed_at: appeal.reviewedAt,
    reviewed_by: appeal.reviewedBy,
    review_remarks: appeal.reviewRemarks,
    created_at: appeal.createdAt,
    student: appeal.student,
    subject: appeal.subject,
    teacher: appeal.teacher,
    reviewer: appeal.reviewer,
  }
}

function mentorCanReview(mentor, student) {
  if (!mentor.department_id || student.departmentId !== mentor.department_id) return false
  return !mentor.section || student.section === mentor.section
}

function statusFilter(req, res, defaultStatus) {
  const status = req.query.status || defaultStatus
  if (status !== 'all' && !appealStatuses.has(status)) {
    res.status(400).json({ error: 'status must be Pending, Approved, Rejected, or all' })
    return null
  }
  return status
}

function isValidScreenshot(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) return false
  if (file.mimetype === 'image/png') {
    return file.buffer.length >= pngSignature.length &&
      file.buffer.subarray(0, pngSignature.length).equals(pngSignature)
  }
  if (file.mimetype === 'image/jpeg') {
    return file.buffer.length >= 3 &&
      file.buffer[0] === 0xff &&
      file.buffer[1] === 0xd8 &&
      file.buffer[2] === 0xff
  }
  return false
}

async function storeScreenshot(file) {
  const directory = path.resolve(__dirname, '../uploads/appeals')
  await fs.mkdir(directory, { recursive: true })
  const extension = file.mimetype === 'image/png' ? '.png' : '.jpg'
  const filename = `${randomUUID()}${extension}`
  const filepath = path.join(directory, filename)
  await fs.writeFile(filepath, file.buffer, { flag: 'wx' })
  return { filepath, url: `/uploads/appeals/${filename}` }
}

async function cleanupScreenshot(filepath) {
  if (!filepath) return
  try {
    await fs.unlink(filepath)
  } catch (error) {
    if (error.code !== 'ENOENT') {
      console.error('Failed to remove an uncommitted appeal screenshot:', error)
    }
  }
}

async function listReviewAppeals(req, res, next) {
  const status = statusFilter(req, res, 'Pending')
  if (!status) return
  if (req.user.role === 'mentor' && !req.user.department_id) {
    return res.status(403).json({ error: 'Mentor department assignment is required' })
  }

  try {
    const studentInclude = {
      model: User,
      as: 'student',
      attributes: ['id', 'name', 'email', 'rollNumber', 'departmentId', 'section'],
    }
    if (req.user.role === 'mentor') {
      studentInclude.where = {
        departmentId: req.user.department_id,
        ...(req.user.section ? { section: req.user.section } : {}),
      }
      studentInclude.required = true
    }

    const appeals = await AbsentAppeal.findAll({
      where: status === 'all' ? {} : { status },
      include: [
        studentInclude,
        { model: Subject, as: 'subject', attributes: ['id', 'name', 'code'] },
        { model: User, as: 'teacher', attributes: ['id', 'name', 'email'] },
        { model: User, as: 'reviewer', attributes: ['id', 'name', 'role'] },
      ],
      order: [['createdAt', 'DESC']],
    })
    return res.json(appeals.map(serializeAppeal))
  } catch (error) {
    return next(error)
  }
}

async function listStudentAppeals(req, res, next) {
  const status = statusFilter(req, res, 'all')
  if (!status) return

  try {
    const appeals = await AbsentAppeal.findAll({
      where: {
        studentId: req.user.id,
        ...(status === 'all' ? {} : { status }),
      },
      include: appealIncludes,
      order: [['createdAt', 'DESC']],
    })
    return res.json(appeals.map(serializeAppeal))
  } catch (error) {
    return next(error)
  }
}

async function listParentAppeals(req, res, next) {
  const studentId = parseId(req.params.studentId)
  if (!studentId) return res.status(400).json({ error: 'Invalid student id' })
  if (req.user.parent_of_student_id !== studentId) {
    return res.status(403).json({ error: 'Parents may only access their linked child' })
  }
  const status = statusFilter(req, res, 'all')
  if (!status) return

  try {
    const appeals = await AbsentAppeal.findAll({
      where: {
        studentId,
        ...(status === 'all' ? {} : { status }),
      },
      include: appealIncludes,
      order: [['createdAt', 'DESC']],
    })
    return res.json(appeals.map(serializeAppeal))
  } catch (error) {
    return next(error)
  }
}

async function submitAppeal(req, res, next) {
  const attendanceRecordId = parseId(req.body?.attendance_record_id)
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : ''
  const notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : ''
  const fullReason = [reason, notes].filter(Boolean).join('\n\n')

  if (!attendanceRecordId) {
    return res.status(400).json({ error: 'A valid attendance_record_id is required' })
  }
  if (!fullReason || fullReason.length > 5000) {
    return res.status(400).json({ error: 'A reason of 1 to 5000 characters is required' })
  }
  if (!req.file) {
    return res.status(400).json({ error: 'A JPG or PNG screenshot is required' })
  }
  if (!isValidScreenshot(req.file)) {
    return res.status(400).json({ error: 'The uploaded file is not a valid JPG or PNG screenshot' })
  }

  let transaction
  let storedFile
  try {
    transaction = await sequelize.transaction()
    const attendance = await AttendanceRecord.findByPk(attendanceRecordId, {
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })
    if (!attendance) {
      await transaction.rollback()
      return res.status(404).json({ error: 'Attendance record not found' })
    }
    if (attendance.studentId !== req.user.id) {
      await transaction.rollback()
      return res.status(403).json({ error: 'You may only appeal your own attendance records' })
    }

    const existing = await AbsentAppeal.findOne({
      where: {
        studentId: attendance.studentId,
        subjectId: attendance.subjectId,
        absentDate: attendance.attendanceDate,
        status: { [Op.in]: ['Pending', 'Approved'] },
      },
      transaction,
    })
    if (existing) {
      await transaction.rollback()
      return res.status(409).json({ error: 'A pending or approved appeal already exists for this absence' })
    }
    if (attendance.status !== 'Absent') {
      await transaction.rollback()
      return res.status(400).json({ error: 'Only an Absent attendance record can be appealed' })
    }

    const subject = await Subject.findByPk(attendance.subjectId, { transaction })
    if (!subject) {
      await transaction.rollback()
      return res.status(409).json({ error: 'The attendance subject is no longer available' })
    }

    storedFile = await storeScreenshot(req.file)
    const appeal = await AbsentAppeal.create(
      {
        studentId: attendance.studentId,
        subjectId: attendance.subjectId,
        teacherId: subject.facultyId,
        absentDate: attendance.attendanceDate,
        reason: fullReason,
        screenshotUrl: storedFile.url,
        status: 'Pending',
      },
      { transaction },
    )
    await transaction.commit()
    const created = await AbsentAppeal.findByPk(appeal.id, { include: appealIncludes })
    return res.status(201).json(serializeAppeal(created))
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback()
    if (storedFile) await cleanupScreenshot(storedFile.filepath)
    return next(error)
  }
}

async function reviewAppeal(req, res, next) {
  const appealId = parseId(req.params.id)
  const status = req.body?.status
  const reviewRemarks = typeof req.body?.review_remarks === 'string'
    ? req.body.review_remarks.trim()
    : ''

  if (!appealId) return res.status(400).json({ error: 'Invalid appeal id' })
  if (status !== 'Approved' && status !== 'Rejected') {
    return res.status(400).json({ error: 'Review status must be Approved or Rejected' })
  }
  if (reviewRemarks.length > 5000) {
    return res.status(400).json({ error: 'Review remarks must be at most 5000 characters' })
  }
  if (status === 'Rejected' && !reviewRemarks) {
    return res.status(400).json({ error: 'Review remarks are required when rejecting an appeal' })
  }

  let transaction
  try {
    transaction = await sequelize.transaction()
    const appeal = await AbsentAppeal.findByPk(appealId, {
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })
    if (!appeal) {
      await transaction.rollback()
      return res.status(404).json({ error: 'Appeal not found' })
    }

    const student = await User.findByPk(appeal.studentId, {
      attributes: ['id', 'departmentId', 'section'],
      transaction,
    })
    if (!student) {
      await transaction.rollback()
      return res.status(409).json({ error: 'Appeal student no longer exists' })
    }
    if (req.user.role === 'mentor' && !mentorCanReview(req.user, student)) {
      await transaction.rollback()
      return res.status(403).json({ error: 'This appeal is outside your assigned department or section' })
    }
    if (appeal.status !== 'Pending') {
      await transaction.rollback()
      return res.status(409).json({ error: 'Only pending appeals can be reviewed' })
    }

    if (status === 'Approved') {
      const attendance = await AttendanceRecord.findOne({
        where: {
          studentId: appeal.studentId,
          subjectId: appeal.subjectId,
          attendanceDate: appeal.absentDate,
        },
        transaction,
        lock: Transaction.LOCK.UPDATE,
      })
      if (!attendance || attendance.status !== 'Absent') {
        await transaction.rollback()
        return res.status(409).json({ error: 'The linked attendance record is no longer Absent' })
      }
      await attendance.update(
        { status: 'Present', markedBy: req.user.id },
        { transaction },
      )
    }

    await appeal.update(
      {
        status,
        reviewRemarks: reviewRemarks || null,
        reviewedBy: req.user.id,
        reviewedAt: new Date(),
      },
      { transaction },
    )
    await transaction.commit()
    const reviewed = await AbsentAppeal.findByPk(appeal.id, { include: appealIncludes })
    await dispatchToStudentAndParentsSafely({
      eventKey: `appeal-review:${appeal.id}:${status}:${appeal.reviewedAt.getTime()}`,
      studentId: appeal.studentId,
      title: `Absent appeal ${status.toLowerCase()}`,
      message: `Your absent appeal for ${appeal.absentDate} was ${status.toLowerCase()}.${reviewRemarks ? ` ${reviewRemarks}` : ''}`,
      type: 'appeal_review',
      referenceId: appeal.id,
    })
    return res.json(serializeAppeal(reviewed))
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback()
    return next(error)
  }
}

async function downloadScreenshot(req, res, next) {
  const appealId = parseId(req.params.id)
  if (!appealId) return res.status(400).json({ error: 'Invalid appeal id' })

  try {
    const appeal = await AbsentAppeal.findByPk(appealId, {
      include: [{
        model: User,
        as: 'student',
        attributes: ['id', 'departmentId', 'section'],
      }],
    })
    if (!appeal) return res.status(404).json({ error: 'Appeal not found' })

    const isStudent = req.user.role === 'student' && appeal.studentId === req.user.id
    const isParent =
      req.user.role === 'parent' &&
      appeal.studentId === req.user.parent_of_student_id
    const isFaculty = req.user.role === 'faculty' && appeal.teacherId === req.user.id
    const isMentor =
      req.user.role === 'mentor' &&
      appeal.student &&
      mentorCanReview(req.user, appeal.student)
    const isAdmin = req.user.role === 'admin'
    if (!(isStudent || isParent || isFaculty || isMentor || isAdmin)) {
      return res.status(403).json({ error: 'You are not allowed to view this appeal screenshot' })
    }

    const filename = path.basename(appeal.screenshotUrl)
    const filepath = path.resolve(__dirname, '../uploads/appeals', filename)
    res.set('Cache-Control', 'private, no-store')
    return res.sendFile(filepath, (error) => {
      if (error && !res.headersSent) {
        if (error.code === 'ENOENT') return res.status(404).json({ error: 'Appeal screenshot not found' })
        return next(error)
      }
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  listReviewAppeals,
  listStudentAppeals,
  listParentAppeals,
  submitAppeal,
  reviewAppeal,
  downloadScreenshot,
}
