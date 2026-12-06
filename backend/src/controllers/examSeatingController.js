const { Op, Transaction, UniqueConstraintError } = require('sequelize')
const { ExamSeating, Subject, User, sequelize } = require('../models')
const { parseId } = require('./adminUtils')
const {
  dispatchToStudentAndParentsSafely,
} = require('../services/notificationService')

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function serializeSeating(seating, assignedRollNumber = null) {
  return {
    id: seating.id,
    exam_name: seating.examName,
    exam_date: seating.examDate,
    shift: seating.shift,
    building: seating.building,
    room_no: seating.roomNo,
    subject_id: seating.subjectId,
    roll_start: seating.rollStart,
    roll_end: seating.rollEnd,
    single_roll_no: seating.singleRollNo,
    roll_number: seating.singleRollNo || assignedRollNumber || seating.rollStart,
    seat_number: seating.seatNumber,
    source_type: seating.sourceType,
    created_by: seating.createdBy,
    created_at: seating.createdAt,
    updated_at: seating.updatedAt,
    subject: seating.subject
      ? { id: seating.subject.id, name: seating.subject.name, code: seating.subject.code }
      : undefined,
    student: seating.student
      ? {
          id: seating.student.id,
          name: seating.student.name,
          roll_number: seating.student.rollNumber,
          department_id: seating.student.departmentId,
        }
      : undefined,
  }
}

function seatingIncludes() {
  return [
    { model: Subject, as: 'subject', attributes: ['id', 'name', 'code'] },
    { model: User, as: 'student', attributes: ['id', 'name', 'rollNumber', 'departmentId'] },
  ]
}

function parseCommonFields(body) {
  const examName = typeof body.exam_name === 'string' ? body.exam_name.trim() : ''
  const shift = typeof body.shift === 'string' ? body.shift.trim() : ''
  const building = typeof body.building === 'string' ? body.building.trim() : ''
  const roomNo = typeof body.room_no === 'string' ? body.room_no.trim() : ''
  const subjectId = parseId(body.subject_id)
  if (!examName || examName.length > 200) return { error: 'exam_name is required and must be at most 200 characters' }
  if (!isDateOnly(body.exam_date)) return { error: 'exam_date must be a valid YYYY-MM-DD date' }
  if (!shift || shift.length > 40) return { error: 'shift is required and must be at most 40 characters' }
  if (!building || building.length > 120) return { error: 'building is required and must be at most 120 characters' }
  if (!roomNo || roomNo.length > 40) return { error: 'room_no is required and must be at most 40 characters' }
  if (!subjectId) return { error: 'subject_id must be a positive integer' }
  return {
    values: {
      examName,
      examDate: body.exam_date,
      shift,
      building,
      roomNo,
      subjectId,
    },
  }
}

function parseAssignments(body) {
  const assignments = Array.isArray(body.assignments)
    ? body.assignments
    : [{ roll_number: body.roll_number, seat_number: body.seat_number }]
  if (assignments.length === 0 || assignments.length > 1000) {
    return { error: 'Provide between 1 and 1000 seating assignments' }
  }
  const normalized = []
  for (const assignment of assignments) {
    const rollNumber = typeof assignment?.roll_number === 'string'
      ? assignment.roll_number.trim()
      : ''
    const seatNumber = typeof assignment?.seat_number === 'string'
      ? assignment.seat_number.trim()
      : ''
    if (!rollNumber || rollNumber.length > 30) {
      return { error: 'Each assignment requires a roll_number of at most 30 characters' }
    }
    if (!seatNumber || seatNumber.length > 30) {
      return { error: 'Each assignment requires a seat_number of at most 30 characters' }
    }
    normalized.push({ rollNumber, seatNumber })
  }
  const rollNumbers = normalized.map((item) => item.rollNumber.toLowerCase())
  if (new Set(rollNumbers).size !== rollNumbers.length) {
    return { error: 'A roll number may appear only once in a seating batch' }
  }
  const seats = normalized.map((item) => item.seatNumber.toLowerCase())
  if (new Set(seats).size !== seats.length) {
    return { error: 'A seat number may appear only once in a seating batch' }
  }
  return { assignments: normalized }
}

function rollFallsInRange(rollNumber, start, end) {
  if (!start || !end) return false
  const roll = rollNumber.toLocaleLowerCase()
  return roll >= start.toLocaleLowerCase() && roll <= end.toLocaleLowerCase()
}

function seatingConflict(existing, assignment, fields, excludeId = null) {
  if (existing.id === excludeId) return false
  const sameSlot =
    existing.examDate === fields.examDate &&
    existing.shift.toLocaleLowerCase() === fields.shift.toLocaleLowerCase()
  if (!sameSlot) return false

  const studentConflict =
    existing.singleRollNo?.toLocaleLowerCase() === assignment.rollNumber.toLocaleLowerCase() ||
    rollFallsInRange(assignment.rollNumber, existing.rollStart, existing.rollEnd)
  const sameRoomSeat =
    existing.building.toLocaleLowerCase() === fields.building.toLocaleLowerCase() &&
    existing.roomNo.toLocaleLowerCase() === fields.roomNo.toLocaleLowerCase() &&
    existing.seatNumber?.toLocaleLowerCase() === assignment.seatNumber.toLocaleLowerCase()
  return studentConflict || sameRoomSeat
}

function serializeError(error) {
  if (error instanceof UniqueConstraintError) {
    return { status: 409, message: 'This student or room seat is already assigned for the same exam date and shift' }
  }
  return null
}

async function validateSubjectAndStudents(fields, assignments) {
  const subject = await Subject.findByPk(fields.subjectId)
  if (!subject) return { error: 'subject_id does not identify an existing subject', status: 400 }
  const students = await User.findAll({
    where: {
      role: 'student',
      isActive: true,
      rollNumber: { [Op.in]: assignments.map((item) => item.rollNumber) },
    },
    attributes: ['id', 'name', 'rollNumber', 'departmentId'],
  })
  const byRoll = new Map(students.map((student) => [student.rollNumber.toLocaleLowerCase(), student]))
  const missingRolls = assignments
    .filter((item) => !byRoll.has(item.rollNumber.toLocaleLowerCase()))
    .map((item) => item.rollNumber)
  if (missingRolls.length) {
    return { error: `Unknown or inactive student roll number(s): ${missingRolls.join(', ')}`, status: 400 }
  }
  const wrongDepartment = assignments
    .map((item) => byRoll.get(item.rollNumber.toLocaleLowerCase()))
    .filter((student) => student.departmentId !== subject.departmentId)
  if (wrongDepartment.length) {
    return { error: 'All students must belong to the subject department', status: 400 }
  }
  return { subject, students: byRoll }
}

async function listAllSeatings(req, res, next) {
  const where = {}
  if (req.query.exam_date !== undefined) {
    if (!isDateOnly(req.query.exam_date)) {
      return res.status(400).json({ error: 'exam_date must be a valid YYYY-MM-DD date' })
    }
    where.examDate = req.query.exam_date
  }
  if (req.query.subject_id !== undefined) {
    const subjectId = parseId(req.query.subject_id)
    if (!subjectId) return res.status(400).json({ error: 'subject_id must be a positive integer' })
    where.subjectId = subjectId
  }
  try {
    const seatings = await ExamSeating.findAll({
      where,
      include: seatingIncludes(),
      order: [['examDate', 'ASC'], ['shift', 'ASC'], ['building', 'ASC'], ['roomNo', 'ASC'], ['seatNumber', 'ASC']],
    })
    return res.json(seatings.map((seating) => serializeSeating(seating)))
  } catch (error) {
    return next(error)
  }
}

async function listStudentSeatings(student, res, next) {
  try {
    const rollNumber = student.rollNumber
    const seatings = await ExamSeating.findAll({
      where: {
        [Op.or]: [
          { singleRollNo: rollNumber },
          {
            rollStart: { [Op.lte]: rollNumber },
            rollEnd: { [Op.gte]: rollNumber },
          },
        ],
      },
      include: seatingIncludes(),
      order: [['examDate', 'ASC'], ['shift', 'ASC']],
    })
    return res.json(seatings.map((seating) => serializeSeating(seating, rollNumber)))
  } catch (error) {
    return next(error)
  }
}

async function getMySeatings(req, res, next) {
  try {
    const student = await User.findByPk(req.user.id, {
      attributes: ['id', 'role', 'isActive', 'rollNumber'],
    })
    if (!student || student.role !== 'student' || !student.isActive) {
      return res.status(403).json({ error: 'An active student account is required' })
    }
    return listStudentSeatings(student, res, next)
  } catch (error) {
    return next(error)
  }
}

async function getLinkedStudentSeatings(req, res, next) {
  const studentId = parseId(req.params.studentId)
  if (!studentId) return res.status(400).json({ error: 'Invalid student id' })
  if (req.user.parent_of_student_id !== studentId) {
    return res.status(403).json({ error: 'Parents may only access their linked child' })
  }
  try {
    const student = await User.findByPk(studentId, {
      attributes: ['id', 'role', 'isActive', 'rollNumber'],
    })
    if (!student || student.role !== 'student' || !student.isActive) {
      return res.status(403).json({ error: 'A linked active student is required' })
    }
    return listStudentSeatings(student, res, next)
  } catch (error) {
    return next(error)
  }
}

async function assignSeatings(req, res, next, existingSeating = null, forceArray = false) {
  const parsedFields = parseCommonFields(req.body || {})
  if (parsedFields.error) return res.status(400).json({ error: parsedFields.error })
  const parsedAssignments = parseAssignments(req.body || {})
  if (parsedAssignments.error) return res.status(400).json({ error: parsedAssignments.error })
  if (existingSeating && parsedAssignments.assignments.length !== 1) {
    return res.status(400).json({ error: 'Update accepts one student assignment at a time' })
  }
  const { values: fields } = parsedFields
  const { assignments } = parsedAssignments
  let transaction
  try {
    const validated = await validateSubjectAndStudents(fields, assignments)
    if (validated.error) return res.status(validated.status).json({ error: validated.error })

    transaction = await sequelize.transaction()
    const existing = await ExamSeating.findAll({
      where: { examDate: fields.examDate, shift: fields.shift },
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })
    for (const assignment of assignments) {
      if (existing.some((record) => seatingConflict(record, assignment, fields, existingSeating?.id))) {
        await transaction.rollback()
        return res.status(409).json({
          error: `Roll number ${assignment.rollNumber} or seat ${assignment.seatNumber} is already assigned for this date and shift`,
        })
      }
    }

    const rows = assignments.map((assignment) => ({
      ...fields,
      rollStart: null,
      rollEnd: null,
      singleRollNo: assignment.rollNumber,
      seatNumber: assignment.seatNumber,
      sourceType: 'single',
      createdBy: req.user.id,
    }))
    let saved
    if (existingSeating) {
      saved = await existingSeating.update(rows[0], { transaction })
    } else {
      saved = await ExamSeating.bulkCreate(rows, { transaction })
    }
    await transaction.commit()
    const ids = existingSeating ? [saved.id] : saved.map((record) => record.id)
    const results = await ExamSeating.findAll({
      where: { id: { [Op.in]: ids } },
      include: seatingIncludes(),
      order: [['id', 'ASC']],
    })
    for (const seating of results) {
      const student = validated.students.get(seating.singleRollNo.toLocaleLowerCase())
      if (!student) continue
      await dispatchToStudentAndParentsSafely({
        eventKey: `exam-seating-assigned:${seating.id}:${seating.updatedAt.getTime()}`,
        studentId: student.id,
        title: 'Exam seating assigned',
        message: `${seating.examName}: ${seating.building}, room ${seating.roomNo}, seat ${seating.seatNumber} on ${seating.examDate}.`,
        type: 'exam_seating_assigned',
        referenceId: seating.id,
      })
    }
    const responseData = existingSeating
      ? serializeSeating(results[0])
      : forceArray || results.length !== 1
        ? results.map((item) => serializeSeating(item))
        : serializeSeating(results[0])
    return res.status(existingSeating ? 200 : 201).json(responseData)
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback()
    const conflict = serializeError(error)
    if (conflict) return res.status(conflict.status).json({ error: conflict.message })
    return next(error)
  }
}

async function createSeating(req, res, next) {
  return assignSeatings(req, res, next)
}

async function bulkAssignSeatings(req, res, next) {
  if (!Array.isArray(req.body?.assignments)) {
    return res.status(400).json({ error: 'assignments must be an array' })
  }
  return assignSeatings(req, res, next, null, true)
}

async function updateSeating(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid seating id' })
  try {
    const seating = await ExamSeating.findByPk(id)
    if (!seating) return res.status(404).json({ error: 'Exam seating not found' })
    return assignSeatings(req, res, next, seating)
  } catch (error) {
    return next(error)
  }
}

async function deleteSeating(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid seating id' })
  try {
    const seating = await ExamSeating.findByPk(id)
    if (!seating) return res.status(404).json({ error: 'Exam seating not found' })
    await seating.destroy()
    return res.json({ message: 'Exam seating deleted' })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  listAllSeatings,
  getMySeatings,
  getLinkedStudentSeatings,
  createSeating,
  bulkAssignSeatings,
  updateSeating,
  deleteSeating,
}
