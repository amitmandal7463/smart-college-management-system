const { Op } = require('sequelize')
const { AlertDispatchLog, Notification, User } = require('../models')
const { parseId } = require('./adminUtils')

function parsePayload(payload) {
  try {
    return JSON.parse(payload)
  } catch {
    return { type: 'unknown', title: 'Alert', message: payload }
  }
}

function serializeNotification(notification) {
  return {
    id: notification.id,
    title: notification.title,
    message: notification.message,
    type: notification.type,
    reference_id: notification.referenceId,
    is_read: notification.isRead,
    created_at: notification.createdAt,
  }
}

async function listNotifications(req, res, next) {
  if (req.query.user_id !== undefined) {
    const requestedUserId = parseId(req.query.user_id)
    if (!requestedUserId) {
      return res.status(400).json({ error: 'user_id must be a positive integer' })
    }
    if (requestedUserId !== req.user.id) {
      return res.status(403).json({ error: 'You may only view your own notifications' })
    }
  }

  try {
    const [notifications, unreadCount] = await Promise.all([
      Notification.findAll({
        where: { userId: req.user.id },
        order: [['createdAt', 'DESC'], ['id', 'DESC']],
        limit: 100,
      }),
      Notification.count({ where: { userId: req.user.id, isRead: false } }),
    ])
    return res.json({
      notifications: notifications.map(serializeNotification),
      unread_count: unreadCount,
    })
  } catch (error) {
    return next(error)
  }
}

async function markNotificationRead(req, res, next) {
  const id = parseId(req.params.id)
  if (!id) return res.status(400).json({ error: 'Invalid notification id' })
  try {
    const notification = await Notification.findByPk(id)
    if (!notification) return res.status(404).json({ error: 'Notification not found' })
    if (notification.userId !== req.user.id) {
      return res.status(403).json({ error: 'You may only update your own notifications' })
    }
    if (!notification.isRead) await notification.update({ isRead: true })
    return res.json(serializeNotification(notification))
  } catch (error) {
    return next(error)
  }
}

async function markAllNotificationsRead(req, res, next) {
  try {
    const [updated] = await Notification.update(
      { isRead: true },
      { where: { userId: req.user.id, isRead: false } },
    )
    return res.json({ updated })
  } catch (error) {
    return next(error)
  }
}

async function listDispatchLogs(req, res, next) {
  const where = {}
  if (req.query.channel !== undefined) {
    const channels = ['in_app', 'email', 'sms_mock', 'voice_call_mock']
    if (!channels.includes(req.query.channel)) {
      return res.status(400).json({ error: 'Invalid dispatch channel' })
    }
    where.channel = req.query.channel
  }
  if (req.query.status !== undefined) {
    const statuses = ['sent', 'failed', 'queued']
    if (!statuses.includes(req.query.status)) {
      return res.status(400).json({ error: 'Invalid dispatch status' })
    }
    where.status = req.query.status
  }
  if (req.query.recipient_user_id !== undefined) {
    const recipientId = parseId(req.query.recipient_user_id)
    if (!recipientId) return res.status(400).json({ error: 'recipient_user_id must be a positive integer' })
    where.recipientUserId = recipientId
  }

  const requestedLimit = req.query.limit === undefined ? 50 : Number(req.query.limit)
  if (!Number.isSafeInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100) {
    return res.status(400).json({ error: 'limit must be an integer between 1 and 100' })
  }

  try {
    if (req.user.role === 'mentor') {
      const departmentStudents = await User.findAll({
        where: { role: 'student', departmentId: req.user.department_id },
        attributes: ['id'],
      })
      const studentIds = departmentStudents.map((student) => student.id)
      const recipients = await User.findAll({
        where: {
          isActive: true,
          [Op.or]: [
            { departmentId: req.user.department_id },
            {
              role: 'parent',
              parentOfStudentId: { [Op.in]: studentIds.length ? studentIds : [0] },
            },
          ],
        },
        attributes: ['id'],
      })
      const recipientIds = recipients.map((recipient) => recipient.id)
      if (where.recipientUserId && !recipientIds.includes(where.recipientUserId)) {
        return res.status(403).json({ error: 'This recipient is outside your department scope' })
      }
      where.recipientUserId = { [Op.in]: recipientIds.length ? recipientIds : [0] }
    }

    const logs = await AlertDispatchLog.findAll({
      where,
      include: [{
        model: User,
        as: 'recipient',
        attributes: ['id', 'name', 'email', 'role', 'departmentId', 'parentOfStudentId'],
        include: [{
          model: User,
          as: 'child',
          attributes: ['id', 'name', 'rollNumber', 'departmentId'],
          required: false,
        }],
      }],
      order: [['createdAt', 'DESC'], ['id', 'DESC']],
      limit: requestedLimit,
    })

    const results = logs
      .map((log) => {
        const payload = parsePayload(log.payload)
        return {
          id: log.id,
          event_key: log.eventKey,
          channel: log.channel,
          status: log.status,
          type: payload.type || 'unknown',
          title: payload.title || 'Alert',
          message: payload.message || '',
          reference_id: payload.reference_id ?? null,
          recipient: log.recipient
            ? {
                id: log.recipient.id,
                name: log.recipient.name,
                email: log.recipient.email,
                role: log.recipient.role,
                department_id: log.recipient.departmentId ?? log.recipient.child?.departmentId ?? null,
                linked_student: log.recipient.child
                  ? {
                      id: log.recipient.child.id,
                      name: log.recipient.child.name,
                      roll_number: log.recipient.child.rollNumber,
                    }
                  : null,
              }
            : null,
          created_at: log.createdAt,
        }
      })
      .filter((log) => req.query.type === undefined || log.type === req.query.type)
    return res.json({ logs: results })
  } catch (error) {
    return next(error)
  }
}

module.exports = {
  listNotifications,
  markNotificationRead,
  markAllNotificationsRead,
  listDispatchLogs,
}
