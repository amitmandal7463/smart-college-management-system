const { Op, Transaction } = require('sequelize')
const {
  CompulsoryAcknowledgment,
  CompulsoryWork,
  Department,
  User,
  sequelize,
} = require('../models')
const { parseId } = require('./adminUtils')
const {
  removeStoredFile,
  storeAttachment,
  storedFilePath,
} = require('../services/fileStorageService')
const {
  dispatchAudienceNotificationsSafely,
} = require('../services/notificationService')

function serializeWork(work) {
  return {
    id: work.id,
    title: work.title,
    description: work.description,
    deadline: work.deadline,
    attachment_url: work.attachmentUrl,
    department_id: work.departmentId,
    created_by: work.createdBy,
    created_at: work.createdAt,
    updated_at: work.updatedAt,
    department: work.department || undefined,
    creator: work.creator || undefined,
  }
}

function parseDeadline(value) {
  if (typeof value !== 'string' || !value.trim()) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

function parseWorkFields(body, current = null) {
  const title = body.title === undefined ? current?.title : body.title
  const description = body.description === undefined ? current?.description : body.description
  const deadlineInput = body.deadline === undefined ? current?.deadline : body.deadline
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 200) {
    return { error: 'title is required and must be at most 200 characters' }
  }
  if (typeof description !== 'string' || !description.trim()) {
    return { error: 'description is required' }
  }
  const deadline = deadlineInput instanceof Date
    ? deadlineInput
    : parseDeadline(deadlineInput)
  if (!deadline) return { error: 'deadline must be a valid date and time' }

  const rawDepartmentId = body.department_id === undefined
    ? current?.departmentId
    : body.department_id
  let departmentId = null
  if (rawDepartmentId !== undefined && rawDepartmentId !== null && rawDepartmentId !== '') {
    departmentId = parseId(rawDepartmentId)
    if (!departmentId) return { error: 'department_id must be a positive integer or null' }
  }

  return {
    values: {
      title: title.trim(),
      description: description.trim(),
      deadline,
      departmentId,
    },
  }
}

async function getLinkedStudent(user) {
  const studentId = user.role === 'student' ? user.id : user.parent_of_student_id
  if (!studentId) return null
  const student = await User.findByPk(studentId, {
    attributes: ['id', 'role', 'isActive', 'departmentId', 'name', 'email', 'rollNumber'],
  })
  return student?.role === 'student' && student.isActive ? student : null
}

function canViewWork(user, work) {
  if (user.role === 'admin') return true
  return work.departmentId === null || work.departmentId === user.department_id
}

function staffCanManageWork(user, work) {
  return user.role === 'admin' || (
    work.createdBy === user.id &&
    work.departmentId !== null &&
    work.departmentId === user.department_id
  )
}

function visibleWorkWhere(user, departmentId) {
  if (user.role === 'admin') return {}
  return { [Op.or]: [{ departmentId: null }, { departmentId }] }
}

function workIncludes() {
  return [
    { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
    { model: User, as: 'creator', attributes: ['id', 'name', 'role'] },
  ]
}

async function listStudentWorks(student) {
  const works = await CompulsoryWork.findAll({
    where: visibleWorkWhere({ role: 'student', department_id: student.departmentId }, student.departmentId),
    include: workIncludes(),
    order: [['deadline', 'ASC']],
  })
  if (works.length === 0) return []

  const workIds = works.map((work) => work.id)
  const now = new Date()
  const expiredIds = works.filter((work) => work.deadline < now).map((work) => work.id)
  if (expiredIds.length) {
    await CompulsoryAcknowledgment.update(
      { status: 'Overdue' },
      { where: { workId: { [Op.in]: expiredIds }, studentId: student.id, status: 'Pending' } },
    )
  }

  const acknowledgments = await CompulsoryAcknowledgment.findAll({
    where: { workId: { [Op.in]: workIds }, studentId: student.id },
  })
  const byWork = new Map(acknowledgments.map((item) => [item.workId, item]))
  return works.map((work) => {
    const acknowledgement = byWork.get(work.id)
    const status = acknowledgement?.status ||
      (work.deadline < now ? 'Overdue' : 'Pending')
    return {
      ...serializeWork(work),
      acknowledgment: {
        status,
        acknowledged_at: acknowledgement?.acknowledgedAt || null,
      },
    }
  })
}

async function getEligibleStudents(work, requestingUser) {
  const departmentId = work.departmentId !== null
    ? work.departmentId
    : requestingUser.role === 'admin'
      ? undefined
      : requestingUser.department_id ?? null
  return User.findAll({
    where: {
      role: 'student',
      isActive: true,
      ...(departmentId === undefined ? {} : { departmentId }),
    },
    attributes: ['id', 'name', 'email', 'rollNumber', 'departmentId', 'section'],
    order: [['rollNumber', 'ASC']],
  })
}

async function getWorkProgress(work, requestingUser) {
  const students = await getEligibleStudents(work, requestingUser)
  const now = new Date()
  if (work.deadline < now) {
    await CompulsoryAcknowledgment.update(
      { status: 'Overdue' },
      { where: { workId: work.id, status: 'Pending' } },
    )
  }

  const acknowledgments = students.length
    ? await CompulsoryAcknowledgment.findAll({
        where: {
          workId: work.id,
          studentId: { [Op.in]: students.map((student) => student.id) },
        },
      })
    : []
  const byStudent = new Map(acknowledgments.map((item) => [item.studentId, item]))
  const studentStatuses = students.map((student) => {
    const acknowledgement = byStudent.get(student.id)
    const status = acknowledgement?.status || (work.deadline < now ? 'Overdue' : 'Pending')
    return {
      id: student.id,
      name: student.name,
      email: student.email,
      roll_number: student.rollNumber,
      department_id: student.departmentId,
      section: student.section,
      status,
      acknowledged_at: acknowledgement?.acknowledgedAt || null,
    }
  })
  const acknowledged = studentStatuses.filter((item) => item.status === 'Acknowledged').length
  const overdue = studentStatuses.filter((item) => item.status === 'Overdue').length
  const pending = studentStatuses.filter((item) => item.status === 'Pending').length

  return {
    students: studentStatuses,
    summary: {
      total_students: students.length,
      acknowledged,
      pending,
      overdue,
    },
  }
}

async function listWorks(req, res, next) {
  try {
    if (['student', 'parent'].includes(req.user.role)) {
      const student = await getLinkedStudent(req.user)
      if (!student) {
        return res.status(403).json({ error: 'A linked active student is required to view compulsory works' })
      }
      if (req.user.role === 'parent' && student.id !== req.user.parent_of_student_id) {
        return res.status(403).json({ error: 'Parents may only access their linked child' })
      }
      return res.json(await listStudentWorks(student))
    }

    const departmentId = req.user.role === 'admin' ? null : req.user.department_id
    const works = await CompulsoryWork.findAll({
      where: visibleWorkWhere(req.user, departmentId),
      include: workIncludes(),
      order: [['deadline', 'ASC']],
    })
    const results = await Promise.all(
      works.map(async (work) => ({
        ...serializeWork(work),
        acknowledgment_progress: await getWorkProgress(work, req.user),
      })),
    )
    return res.json(results)
  } catch (error) {
    return next(error)
  }
}

async function listParentWorks(req, res, next) {
  const studentId = parseId(req.params.studentId)
  if (!studentId) return res.status(400).json({ error: 'Invalid student id' })
  if (req.user.parent_of_student_id !== studentId) {
    return res.status(403).json({ error: 'Parents may only access their linked child' })
  }

  try {
    const student = await getLinkedStudent(req.user)
    if (!student || student.id !== studentId) {
      return res.status(403).json({ error: 'A linked active student is required' })
    }
    return res.json(await listStudentWorks(student))
  } catch (error) {
    return next(error)
  }
}

async function createWork(req, res, next) {
  let storedFile
  let transaction
  try {
    const { values, error } = parseWorkFields(req.body || {})
    if (error) return res.status(400).json({ error })
    if (req.user.role !== 'admin') {
      if (!req.user.department_id || values.departmentId !== req.user.department_id) {
        return res.status(403).json({ error: 'Faculty and mentors may only create work for their department' })
      }
    }
    if (values.departmentId && !(await Department.findByPk(values.departmentId))) {
      return res.status(400).json({ error: 'department_id does not identify an existing department' })
    }

    const eligibleStudents = await User.findAll({
      where: {
        role: 'student',
        isActive: true,
        ...(values.departmentId ? { departmentId: values.departmentId } : {}),
      },
      attributes: ['id'],
    })
    if (req.file) storedFile = await storeAttachment(req.file, 'notices')

    transaction = await sequelize.transaction()
    const work = await CompulsoryWork.create(
      {
        ...values,
        attachmentUrl: storedFile?.url || null,
        createdBy: req.user.id,
      },
      { transaction },
    )
    if (eligibleStudents.length) {
      await CompulsoryAcknowledgment.bulkCreate(
        eligibleStudents.map((student) => ({
          workId: work.id,
          studentId: student.id,
          status: 'Pending',
        })),
        { transaction },
      )
    }
    await transaction.commit()
    const created = await CompulsoryWork.findByPk(work.id, { include: workIncludes() })
    await dispatchAudienceNotificationsSafely({
      audience: {
        departmentId: values.departmentId,
        allDepartments: values.departmentId === null,
      },
      eventKey: `compulsory-work-created:${work.id}`,
      title: 'New compulsory work',
      message: `${work.title} is due ${work.deadline.toLocaleString()}.`,
      type: 'compulsory_work_created',
      referenceId: work.id,
    })
    return res.status(201).json({
      ...serializeWork(created),
      acknowledgment_progress: await getWorkProgress(created, req.user),
    })
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback()
    if (storedFile) {
      try {
        await removeStoredFile(storedFile.filepath)
      } catch (cleanupError) {
        console.error('Failed to clean up compulsory work attachment:', cleanupError)
      }
    }
    return next(error)
  }
}

async function updateWork(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid work id' })
  let storedFile
  let transaction

  try {
    const work = await CompulsoryWork.findByPk(id)
    if (!work) return res.status(404).json({ error: 'Compulsory work not found' })
    if (!staffCanManageWork(req.user, work)) {
      return res.status(403).json({ error: 'You may only update work you created within your department' })
    }

    const { values, error } = parseWorkFields(req.body || {}, work)
    if (error) return res.status(400).json({ error })
    if (req.user.role !== 'admin' && values.departmentId !== req.user.department_id) {
      return res.status(403).json({ error: 'Faculty and mentors may only assign work to their department' })
    }
    if (values.departmentId && !(await Department.findByPk(values.departmentId))) {
      return res.status(400).json({ error: 'department_id does not identify an existing department' })
    }

    const previousFile = storedFilePath(work.attachmentUrl, 'notices')
    if (req.file) {
      storedFile = await storeAttachment(req.file, 'notices')
      values.attachmentUrl = storedFile.url
    } else if (req.body.remove_attachment === 'true' || req.body.remove_attachment === true) {
      values.attachmentUrl = null
    }
    transaction = await sequelize.transaction()
    await work.update(values, { transaction })

    const eligibleStudents = await User.findAll({
      where: {
        role: 'student',
        isActive: true,
        ...(work.departmentId ? { departmentId: work.departmentId } : {}),
      },
      attributes: ['id'],
      transaction,
    })
    if (eligibleStudents.length) {
      await CompulsoryAcknowledgment.bulkCreate(
        eligibleStudents.map((student) => ({ workId: work.id, studentId: student.id, status: 'Pending' })),
        { ignoreDuplicates: true, transaction },
      )
    }
    await transaction.commit()

    if (previousFile && (req.file || values.attachmentUrl === null)) {
      try {
        await removeStoredFile(previousFile)
      } catch (cleanupError) {
        console.error('Failed to remove replaced compulsory work attachment:', cleanupError)
      }
    }
    const updated = await CompulsoryWork.findByPk(work.id, { include: workIncludes() })
    return res.json({
      ...serializeWork(updated),
      acknowledgment_progress: await getWorkProgress(updated, req.user),
    })
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback()
    if (storedFile) {
      try {
        await removeStoredFile(storedFile.filepath)
      } catch (cleanupError) {
        console.error('Failed to clean up uncommitted compulsory work attachment:', cleanupError)
      }
    }
    return next(error)
  }
}

async function deleteWork(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid work id' })

  try {
    const work = await CompulsoryWork.findByPk(id)
    if (!work) return res.status(404).json({ error: 'Compulsory work not found' })
    if (!staffCanManageWork(req.user, work)) {
      return res.status(403).json({ error: 'You may only delete work you created within your department' })
    }
    const filepath = storedFilePath(work.attachmentUrl, 'notices')
    await work.destroy()
    if (filepath) await removeStoredFile(filepath)
    return res.json({ message: 'Compulsory work deleted' })
  } catch (error) {
    return next(error)
  }
}

async function getWorkAcknowledgments(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid work id' })

  try {
    const work = await CompulsoryWork.findByPk(id, { include: workIncludes() })
    if (!work) return res.status(404).json({ error: 'Compulsory work not found' })
    if (!canViewWork(req.user, work)) {
      return res.status(403).json({ error: 'This work is outside your department scope' })
    }

    const progress = await getWorkProgress(work, req.user)
    return res.json({
      work: serializeWork(work),
      summary: progress.summary,
      students: progress.students,
    })
  } catch (error) {
    return next(error)
  }
}

async function acknowledgeWork(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid work id' })
  let transaction

  try {
    transaction = await sequelize.transaction()
    const work = await CompulsoryWork.findByPk(id, {
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })
    if (!work) {
      await transaction.rollback()
      return res.status(404).json({ error: 'Compulsory work not found' })
    }
    if (work.departmentId !== null && work.departmentId !== req.user.department_id) {
      await transaction.rollback()
      return res.status(403).json({ error: 'This work is outside your department scope' })
    }

    let acknowledgement = await CompulsoryAcknowledgment.findOne({
      where: { workId: id, studentId: req.user.id },
      transaction,
      lock: Transaction.LOCK.UPDATE,
    })
    if (acknowledgement?.status === 'Acknowledged') {
      await transaction.commit()
      return res.json({
        id: acknowledgement.id,
        work_id: id,
        student_id: req.user.id,
        status: 'Acknowledged',
        acknowledged_at: acknowledgement.acknowledgedAt,
        already_acknowledged: true,
      })
    }

    const acknowledgedAt = new Date()
    if (acknowledgement) {
      await acknowledgement.update(
        { status: 'Acknowledged', acknowledgedAt },
        { transaction },
      )
    } else {
      acknowledgement = await CompulsoryAcknowledgment.create(
        { workId: id, studentId: req.user.id, status: 'Acknowledged', acknowledgedAt },
        { transaction },
      )
    }
    await transaction.commit()
    return res.json({
      id: acknowledgement.id,
      work_id: id,
      student_id: req.user.id,
      status: acknowledgement.status,
      acknowledged_at: acknowledgement.acknowledgedAt,
      already_acknowledged: false,
    })
  } catch (error) {
    if (transaction && !transaction.finished) await transaction.rollback()
    return next(error)
  }
}

async function downloadWorkAttachment(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid work id' })

  try {
    const work = await CompulsoryWork.findByPk(id)
    if (!work) return res.status(404).json({ error: 'Compulsory work not found' })
    if (['student', 'parent'].includes(req.user.role)) {
      const student = await getLinkedStudent(req.user)
      if (!student) return res.status(403).json({ error: 'A linked active student is required' })
      if (work.departmentId !== null && work.departmentId !== student.departmentId) {
        return res.status(403).json({ error: 'This work is outside your department scope' })
      }
    } else if (!canViewWork(req.user, work)) {
      return res.status(403).json({ error: 'This work is outside your department scope' })
    }
    if (!work.attachmentUrl) return res.status(404).json({ error: 'Work has no attachment' })

    const filepath = storedFilePath(work.attachmentUrl, 'notices')
    res.set('Cache-Control', 'private, no-store')
    return res.sendFile(filepath, (error) => {
      if (error && !res.headersSent) {
        if (error.code === 'ENOENT') return res.status(404).json({ error: 'Work attachment not found' })
        return next(error)
      }
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  listWorks,
  listParentWorks,
  createWork,
  updateWork,
  deleteWork,
  getWorkAcknowledgments,
  acknowledgeWork,
  downloadWorkAttachment,
}
