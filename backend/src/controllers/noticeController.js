const { Op } = require('sequelize')
const { Department, Notice, User } = require('../models')
const { parseId } = require('./adminUtils')
const {
  removeStoredFile,
  storeAttachment,
  storedFilePath,
} = require('../services/fileStorageService')
const {
  dispatchAudienceNotificationsSafely,
} = require('../services/notificationService')

const priorities = new Set(['Normal', 'Important', 'Urgent'])

function serializeNotice(notice) {
  return {
    id: notice.id,
    title: notice.title,
    description: notice.description,
    category: notice.category,
    priority: notice.priority,
    department_id: notice.departmentId,
    attachment_url: notice.attachmentUrl,
    publish_date: notice.publishDate,
    expiry_date: notice.expiryDate,
    is_archived: notice.isArchived,
    created_by: notice.createdBy,
    created_at: notice.createdAt,
    updated_at: notice.updatedAt,
    department: notice.department || undefined,
    creator: notice.creator || undefined,
  }
}

function parseDate(value, field, optional = false) {
  if ((value === undefined || value === null || value === '') && optional) {
    return { value: null }
  }
  const date = value instanceof Date ? value : new Date(value)
  if (typeof value !== 'string' && !(value instanceof Date)) {
    return { error: `${field} must be a valid date` }
  }
  if (Number.isNaN(date.getTime())) return { error: `${field} must be a valid date` }
  return { value: date }
}

function parseBoolean(value, field, fallback) {
  if (value === undefined) return { value: fallback }
  if (value === true || value === 'true') return { value: true }
  if (value === false || value === 'false') return { value: false }
  return { error: `${field} must be a boolean` }
}

function parseNoticeFields(body, current = null) {
  const title = body.title === undefined ? current?.title : body.title
  const description = body.description === undefined ? current?.description : body.description
  const category = body.category === undefined ? current?.category : body.category
  const priority = body.priority === undefined ? current?.priority || 'Normal' : body.priority
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 200) {
    return { error: 'title is required and must be at most 200 characters' }
  }
  if (typeof description !== 'string' || !description.trim()) {
    return { error: 'description is required' }
  }
  if (typeof category !== 'string' || !category.trim() || category.trim().length > 80) {
    return { error: 'category is required and must be at most 80 characters' }
  }
  if (!priorities.has(priority)) {
    return { error: 'priority must be Normal, Important, or Urgent' }
  }

  const rawDepartmentId = body.department_id === undefined
    ? current?.departmentId
    : body.department_id
  let departmentId = null
  if (rawDepartmentId !== undefined && rawDepartmentId !== null && rawDepartmentId !== '') {
    departmentId = parseId(rawDepartmentId)
    if (!departmentId) return { error: 'department_id must be a positive integer or null' }
  }

  const publishDate = parseDate(
    body.publish_date === undefined ? current?.publishDate || new Date() : body.publish_date,
    'publish_date',
  )
  const expiryDate = parseDate(
    body.expiry_date === undefined ? current?.expiryDate : body.expiry_date,
    'expiry_date',
    true,
  )
  if (publishDate.error) return publishDate
  if (expiryDate.error) return expiryDate
  if (expiryDate.value && expiryDate.value < publishDate.value) {
    return { error: 'expiry_date cannot be earlier than publish_date' }
  }
  const isArchived = parseBoolean(body.is_archived, 'is_archived', current?.isArchived || false)
  if (isArchived.error) return isArchived

  return {
    values: {
      title: title.trim(),
      description: description.trim(),
      category: category.trim(),
      priority,
      departmentId,
      publishDate: publishDate.value,
      expiryDate: expiryDate.value,
      isArchived: isArchived.value,
    },
  }
}

async function getAudienceDepartmentId(user) {
  if (user.role !== 'parent') return { valid: true, departmentId: user.department_id }
  if (!user.parent_of_student_id) return { valid: false, departmentId: null }
  const student = await User.findByPk(user.parent_of_student_id, {
    attributes: ['id', 'role', 'isActive', 'departmentId'],
  })
  if (!student || student.role !== 'student' || !student.isActive) {
    return { valid: false, departmentId: null }
  }
  return { valid: true, departmentId: student.departmentId }
}

async function canReadNotice(user, notice) {
  if (user.role === 'admin') return true
  const audience = await getAudienceDepartmentId(user)
  if (!audience.valid) return false
  if (!['admin', 'faculty', 'mentor'].includes(user.role)) {
    const now = new Date()
    if (notice.isArchived || notice.publishDate > now || (notice.expiryDate && notice.expiryDate < now)) {
      return false
    }
  }
  const departmentId = audience.departmentId
  return notice.departmentId === null || notice.departmentId === departmentId
}

function noticeIncludes() {
  return [
    { model: Department, as: 'department', attributes: ['id', 'name', 'code'] },
    { model: User, as: 'creator', attributes: ['id', 'name', 'role'] },
  ]
}

async function listNotices(req, res, next) {
  try {
    const audience = await getAudienceDepartmentId(req.user)
    if (!audience.valid) {
      return res.status(403).json({ error: 'A linked student is required to view notices' })
    }
    const departmentId = audience.departmentId

    const clauses = []
    if (req.user.role !== 'admin') {
      clauses.push({ [Op.or]: [{ departmentId: null }, { departmentId }] })
    }
    const canManage = ['admin', 'faculty', 'mentor'].includes(req.user.role)
    if (!canManage || req.query.include_archived !== 'true') {
      clauses.push({ isArchived: false })
    }
    if (!canManage) {
      const now = new Date()
      clauses.push({ publishDate: { [Op.lte]: now } })
      clauses.push({ [Op.or]: [{ expiryDate: null }, { expiryDate: { [Op.gte]: now } }] })
    }

    const notices = await Notice.findAll({
      where: clauses.length ? { [Op.and]: clauses } : {},
      include: noticeIncludes(),
      order: [['publishDate', 'DESC'], ['createdAt', 'DESC']],
    })
    return res.json(notices.map(serializeNotice))
  } catch (error) {
    return next(error)
  }
}

async function createNotice(req, res, next) {
  let storedFile
  try {
    const { values, error } = parseNoticeFields(req.body || {})
    if (error) return res.status(400).json({ error })
    if (req.user.role !== 'admin') {
      if (!req.user.department_id || values.departmentId !== req.user.department_id) {
        return res.status(403).json({ error: 'Faculty and mentors may only publish to their department' })
      }
    }
    if (values.departmentId && !(await Department.findByPk(values.departmentId))) {
      return res.status(400).json({ error: 'department_id does not identify an existing department' })
    }
    if (req.file) storedFile = await storeAttachment(req.file, 'notices')

    const notice = await Notice.create({
      ...values,
      attachmentUrl: storedFile?.url || null,
      createdBy: req.user.id,
    })
    const created = await Notice.findByPk(notice.id, { include: noticeIncludes() })
    await dispatchAudienceNotificationsSafely({
      audience: {
        departmentId: values.departmentId,
        allDepartments: values.departmentId === null,
      },
      eventKey: `notice-created:${notice.id}`,
      title: 'New college notice',
      message: notice.title,
      type: 'notice_created',
      referenceId: notice.id,
    })
    return res.status(201).json(serializeNotice(created))
  } catch (error) {
    if (storedFile) {
      try {
        await removeStoredFile(storedFile.filepath)
      } catch (cleanupError) {
        console.error('Failed to clean up notice attachment:', cleanupError)
      }
    }
    return next(error)
  }
}

async function updateNotice(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid notice id' })

  let storedFile
  try {
    const notice = await Notice.findByPk(id)
    if (!notice) return res.status(404).json({ error: 'Notice not found' })
    if (
      req.user.role !== 'admin' &&
      (notice.createdBy !== req.user.id || notice.departmentId !== req.user.department_id)
    ) {
      return res.status(403).json({ error: 'You may only update notices you created for your department' })
    }

    const { values, error } = parseNoticeFields(req.body || {}, notice)
    if (error) return res.status(400).json({ error })
    if (req.user.role !== 'admin' && values.departmentId !== req.user.department_id) {
      return res.status(403).json({ error: 'Faculty and mentors may only publish to their department' })
    }
    if (values.departmentId && !(await Department.findByPk(values.departmentId))) {
      return res.status(400).json({ error: 'department_id does not identify an existing department' })
    }

    const previousFile = storedFilePath(notice.attachmentUrl, 'notices')
    if (req.file) {
      storedFile = await storeAttachment(req.file, 'notices')
      values.attachmentUrl = storedFile.url
    } else if (req.body.remove_attachment === 'true' || req.body.remove_attachment === true) {
      values.attachmentUrl = null
    }
    await notice.update(values)

    if (previousFile && (req.file || values.attachmentUrl === null)) {
      try {
        await removeStoredFile(previousFile)
      } catch (cleanupError) {
        console.error('Failed to remove replaced notice attachment:', cleanupError)
      }
    }

    const updated = await Notice.findByPk(notice.id, { include: noticeIncludes() })
    return res.json(serializeNotice(updated))
  } catch (error) {
    if (storedFile) {
      try {
        await removeStoredFile(storedFile.filepath)
      } catch (cleanupError) {
        console.error('Failed to clean up uncommitted notice attachment:', cleanupError)
      }
    }
    return next(error)
  }
}

async function deleteNotice(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid notice id' })

  try {
    const notice = await Notice.findByPk(id)
    if (!notice) return res.status(404).json({ error: 'Notice not found' })
    if (
      req.user.role !== 'admin' &&
      (notice.createdBy !== req.user.id || notice.departmentId !== req.user.department_id)
    ) {
      return res.status(403).json({ error: 'You may only delete notices you created for your department' })
    }

    const filepath = storedFilePath(notice.attachmentUrl, 'notices')
    await notice.destroy()
    if (filepath) await removeStoredFile(filepath)
    return res.json({ message: 'Notice deleted' })
  } catch (error) {
    return next(error)
  }
}

async function downloadNoticeAttachment(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid notice id' })

  try {
    const notice = await Notice.findByPk(id)
    if (!notice) return res.status(404).json({ error: 'Notice not found' })
    if (!(await canReadNotice(req.user, notice))) {
      return res.status(403).json({ error: 'This notice is outside your audience' })
    }
    if (!notice.attachmentUrl) return res.status(404).json({ error: 'Notice has no attachment' })

    const filepath = storedFilePath(notice.attachmentUrl, 'notices')
    res.set('Cache-Control', 'private, no-store')
    return res.sendFile(filepath, (error) => {
      if (error && !res.headersSent) {
        if (error.code === 'ENOENT') return res.status(404).json({ error: 'Notice attachment not found' })
        return next(error)
      }
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  listNotices,
  createNotice,
  updateNotice,
  deleteNotice,
  downloadNoticeAttachment,
}
