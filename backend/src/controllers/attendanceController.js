const { Op, Transaction } = require('sequelize')
const {
  AttendanceRecord,
  Department,
  Holiday,
  Subject,
  User,
  sequelize,
} = require('../models')
const { parseId } = require('./adminUtils')
const {
  dispatchToStudentAndParentsSafely,
} = require('../services/notificationService')

const validStatuses = new Set(['Present', 'Absent'])

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

function serializeRecord(record) {
  return {
    id: record.id,
    student_id: record.studentId,
    subject_id: record.subjectId,
    attendance_date: record.attendanceDate,
    status: record.status,
    marked_by: record.markedBy,
    subject: record.subject
      ? {
          id: record.subject.id,
          name: record.subject.name,
          code: record.subject.code,
        }
      : undefined,
  }
}

async function findFacultySubject(subjectId, facultyId, res) {
  const subject = await Subject.findByPk(subjectId)
  if (!subject) {
    res.status(404).json({ error: 'Subject not found' })
    return null
  }
  if (subject.facultyId !== facultyId) {
    res.status(403).json({ error: 'You are not assigned to this subject' })
    return null
  }
  return subject
}

async function isHoliday(date, departmentId) {
  return Holiday.findOne({
    where: {
      holidayDate: date,
      [Op.or]: [{ departmentId: null }, { departmentId }],
    },
    attributes: ['id', 'title'],
  })
}

async function listFacultySubjects(req, res, next) {
  try {
    const subjects = await Subject.findAll({
      where: { facultyId: req.user.id },
      include: [{ model: Department, as: 'department', attributes: ['id', 'name', 'code'] }],
      order: [['name', 'ASC']],
    })
    return res.json(
      subjects.map((subject) => ({
        id: subject.id,
        name: subject.name,
        code: subject.code,
        department_id: subject.departmentId,
        department: subject.department,
      })),
    )
  } catch (error) {
    return next(error)
  }
}

async function getSubjectRoster(req, res, next) {
  const subjectId = parseId(req.params.subjectId)
  const date = req.query.date
  if (!subjectId) return res.status(400).json({ error: 'Invalid subject id' })
  if (!isDateOnly(date)) return res.status(400).json({ error: 'A valid date query parameter is required (YYYY-MM-DD)' })

  try {
    const subject = await findFacultySubject(subjectId, req.user.id, res)
    if (!subject) return

    const holiday = await isHoliday(date, subject.departmentId)
    if (holiday) {
      return res.status(400).json({ error: `Attendance cannot be marked on holiday: ${holiday.title}` })
    }

    const students = await User.findAll({
      where: {
        role: 'student',
        departmentId: subject.departmentId,
        isActive: true,
      },
      attributes: ['id', 'name', 'rollNumber', 'section'],
      order: [['rollNumber', 'ASC']],
    })
    const records = students.length
      ? await AttendanceRecord.findAll({
          where: {
            subjectId,
            attendanceDate: date,
            studentId: { [Op.in]: students.map((student) => student.id) },
          },
          attributes: ['studentId', 'status'],
        })
      : []
    const attendanceByStudent = new Map(records.map((record) => [record.studentId, record.status]))

    return res.json({
      subject: { id: subject.id, name: subject.name, code: subject.code },
      attendance_date: date,
      students: students.map((student) => ({
        id: student.id,
        name: student.name,
        roll_number: student.rollNumber,
        section: student.section,
        status: attendanceByStudent.get(student.id) || null,
      })),
    })
  } catch (error) {
    return next(error)
  }
}

async function saveSubjectAttendance(req, res, next) {
  const subjectId = parseId(req.params.subjectId)
  const { attendance_date: date, records } = req.body || {}
  if (!subjectId) return res.status(400).json({ error: 'Invalid subject id' })
  if (!isDateOnly(date)) return res.status(400).json({ error: 'A valid attendance_date is required (YYYY-MM-DD)' })
  if (!Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ error: 'records must contain at least one student attendance entry' })
  }

  const normalizedRecords = []
  const studentIds = new Set()
  for (const record of records) {
    const studentId = parseId(record?.student_id)
    if (!studentId) return res.status(400).json({ error: 'Each record needs a valid student_id' })
    if (studentIds.has(studentId)) {
      return res.status(400).json({ error: `Duplicate attendance entry for student_id ${studentId}` })
    }
    if (!validStatuses.has(record.status)) {
      return res.status(400).json({ error: 'Attendance status must be Present or Absent' })
    }
    studentIds.add(studentId)
    normalizedRecords.push({ studentId, status: record.status })
  }

  try {
    const subject = await findFacultySubject(subjectId, req.user.id, res)
    if (!subject) return

    const holiday = await isHoliday(date, subject.departmentId)
    if (holiday) {
      return res.status(400).json({ error: `Attendance cannot be marked on holiday: ${holiday.title}` })
    }

    const students = await User.findAll({
      where: {
        id: { [Op.in]: [...studentIds] },
        role: 'student',
        departmentId: subject.departmentId,
        isActive: true,
      },
      attributes: ['id'],
    })
    if (students.length !== studentIds.size) {
      return res.status(400).json({ error: 'Every student must be active and belong to this subject department' })
    }

    const transaction = await sequelize.transaction()
    let newlyAbsentStudentIds = []
    try {
      const previousRecords = await AttendanceRecord.findAll({
        where: {
          subjectId,
          attendanceDate: date,
          studentId: { [Op.in]: [...studentIds] },
        },
        attributes: ['studentId', 'status'],
        transaction,
        lock: Transaction.LOCK.UPDATE,
      })
      const previousStatus = new Map(
        previousRecords.map((record) => [record.studentId, record.status]),
      )
      await AttendanceRecord.bulkCreate(
        normalizedRecords.map((record) => ({
          studentId: record.studentId,
          subjectId,
          attendanceDate: date,
          status: record.status,
          markedBy: req.user.id,
        })),
        {
          updateOnDuplicate: ['status', 'markedBy', 'updatedAt'],
          transaction,
        },
      )
      newlyAbsentStudentIds = normalizedRecords
        .filter((record) => record.status === 'Absent' && previousStatus.get(record.studentId) !== 'Absent')
        .map((record) => record.studentId)
      await transaction.commit()
    } catch (error) {
      await transaction.rollback()
      throw error
    }

    const savedRecords = await AttendanceRecord.findAll({
      where: {
        subjectId,
        attendanceDate: date,
        studentId: { [Op.in]: [...studentIds] },
      },
      include: [{ model: Subject, as: 'subject', attributes: ['id', 'name', 'code'] }],
      order: [['studentId', 'ASC']],
    })
    const savedByStudent = new Map(savedRecords.map((record) => [record.studentId, record]))
    for (const studentId of newlyAbsentStudentIds) {
      const attendance = savedByStudent.get(studentId)
      if (!attendance) continue
      await dispatchToStudentAndParentsSafely({
        eventKey: `attendance-absent:${attendance.id}:${attendance.updatedAt.getTime()}`,
        studentId,
        title: 'Absent attendance recorded',
        message: `You were marked absent for ${subject.code} on ${date}.`,
        type: 'attendance_absent',
        referenceId: attendance.id,
      })
    }
    return res.json({ saved: savedRecords.length, records: savedRecords.map(serializeRecord) })
  } catch (error) {
    return next(error)
  }
}

async function buildStudentAttendance(studentId, res) {
  const student = await User.findByPk(studentId, {
    attributes: ['id', 'name', 'email', 'rollNumber', 'departmentId', 'section', 'role', 'isActive'],
  })
  if (!student || student.role !== 'student' || !student.isActive) {
    res.status(404).json({ error: 'Student not found' })
    return null
  }

  const records = await AttendanceRecord.findAll({
    where: { studentId },
    include: [{ model: Subject, as: 'subject', attributes: ['id', 'name', 'code'] }],
    order: [['attendanceDate', 'DESC'], ['id', 'DESC']],
  })
  const bySubject = new Map()
  let present = 0
  let absent = 0

  for (const record of records) {
    if (record.status === 'Present') present += 1
    if (record.status === 'Absent') absent += 1
    const subjectId = record.subjectId
    if (!bySubject.has(subjectId)) {
      bySubject.set(subjectId, {
        subject: record.subject,
        total_classes: 0,
        present: 0,
        absent: 0,
      })
    }
    const summary = bySubject.get(subjectId)
    summary.total_classes += 1
    if (record.status === 'Present') summary.present += 1
    if (record.status === 'Absent') summary.absent += 1
  }

  const percentage = (attended, total) => (total ? Math.round((attended / total) * 10000) / 100 : 0)
  for (const summary of bySubject.values()) {
    summary.attendance_percentage = percentage(summary.present, summary.total_classes)
  }

  return {
    student: {
      id: student.id,
      name: student.name,
      email: student.email,
      roll_number: student.rollNumber,
      department_id: student.departmentId,
      section: student.section,
    },
    summary: {
      total_classes: records.length,
      present,
      absent,
      attendance_percentage: percentage(present, records.length),
    },
    by_subject: [...bySubject.values()],
    records: records.map(serializeRecord),
  }
}

async function getMyAttendance(req, res, next) {
  try {
    const attendance = await buildStudentAttendance(req.user.id, res)
    if (!attendance) return
    return res.json(attendance)
  } catch (error) {
    return next(error)
  }
}

async function getLinkedStudentAttendance(req, res, next) {
  const studentId = parseId(req.params.studentId)
  if (!studentId) return res.status(400).json({ error: 'Invalid student id' })
  if (req.user.parent_of_student_id !== studentId) {
    return res.status(403).json({ error: 'Parents may only access their linked child' })
  }

  try {
    const attendance = await buildStudentAttendance(studentId, res)
    if (!attendance) return
    return res.json(attendance)
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  listFacultySubjects,
  getSubjectRoster,
  saveSubjectAttendance,
  getMyAttendance,
  getLinkedStudentAttendance,
}
