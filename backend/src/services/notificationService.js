const { Op } = require('sequelize')
const { AlertDispatchLog, Notification, User, sequelize } = require('../models')

function uniqueIds(values) {
  return [...new Set(values.map(Number).filter((value) => Number.isSafeInteger(value) && value > 0))]
}

async function dispatchNotifications({
  eventKey,
  userIds,
  title,
  message,
  type,
  referenceId = null,
}) {
  if (!eventKey || typeof eventKey !== 'string' || eventKey.length > 180) {
    throw new TypeError('Notification eventKey must be a non-empty string no longer than 180 characters')
  }
  if (!title || title.length > 200 || !message || !type || type.length > 60) {
    throw new TypeError('Notification title, message, and type must match the notification schema')
  }

  const recipients = uniqueIds(userIds)
  if (!recipients.length) return { dispatched: 0 }

  const activeUsers = await User.findAll({
    where: { id: { [Op.in]: recipients }, isActive: true },
    attributes: ['id'],
  })
  if (!activeUsers.length) return { dispatched: 0 }

  const payload = JSON.stringify({ type, reference_id: referenceId, title, message })
  const transaction = await sequelize.transaction()
  let dispatched = 0
  try {
    for (const recipient of activeUsers) {
      const key = `${eventKey}:${recipient.id}:in_app`
      const [log, created] = await AlertDispatchLog.findOrCreate({
        where: { eventKey: key },
        defaults: {
          eventKey: key,
          recipientUserId: recipient.id,
          channel: 'in_app',
          payload,
          status: 'sent',
        },
        transaction,
      })
      if (!created) continue

      await Notification.create(
        {
          userId: recipient.id,
          title,
          message,
          type,
          referenceId,
          isRead: false,
        },
        { transaction },
      )
      dispatched += 1
      console.log(`[notification:${type}] recipient=${recipient.id} channel=in_app status=sent`)
    }
    await transaction.commit()
    return { dispatched }
  } catch (error) {
    if (!transaction.finished) await transaction.rollback()
    throw error
  }
}

async function dispatchNotificationsSafely(event) {
  try {
    return await dispatchNotifications(event)
  } catch (error) {
    console.error(`Alert dispatch failed for ${event.eventKey}:`, error)
    return { dispatched: 0, failed: true }
  }
}

async function dispatchAudienceNotificationsSafely({ audience, ...event }) {
  try {
    const userIds = await getAudienceUserIds(audience)
    return await dispatchNotificationsSafely({ ...event, userIds })
  } catch (error) {
    console.error(`Alert audience lookup failed for ${event.eventKey}:`, error)
    return { dispatched: 0, failed: true }
  }
}

async function dispatchToStudentAndParentsSafely({ studentId, ...event }) {
  try {
    const parentIds = await getParentRecipientIds(studentId)
    return await dispatchNotificationsSafely({
      ...event,
      userIds: [studentId, ...parentIds],
    })
  } catch (error) {
    console.error(`Alert recipient lookup failed for ${event.eventKey}:`, error)
    return { dispatched: 0, failed: true }
  }
}

async function getAudienceUserIds({ departmentId = null, allDepartments = false }) {
  const targetRoles = allDepartments
    ? ['admin', 'faculty', 'mentor', 'student']
    : ['faculty', 'mentor', 'student']
  const roleUsers = await User.findAll({
    where: {
      isActive: true,
      role: { [Op.in]: targetRoles },
      ...(!allDepartments && departmentId !== null ? { departmentId } : {}),
    },
    attributes: ['id', 'role'],
  })
  let studentIds = roleUsers.filter((user) => user.role === 'student').map((user) => user.id)
  if (allDepartments) {
    studentIds = roleUsers.filter((user) => user.role === 'student').map((user) => user.id)
  }

  const parentWhere = {
    role: 'parent',
    isActive: true,
    parentOfStudentId: { [Op.in]: studentIds.length ? studentIds : [0] },
  }
  if (allDepartments && !studentIds.length) delete parentWhere.parentOfStudentId
  const parents = await User.findAll({ where: parentWhere, attributes: ['id'] })
  return uniqueIds([...roleUsers.map((user) => user.id), ...parents.map((parent) => parent.id)])
}

async function getParentRecipientIds(studentId) {
  const parents = await User.findAll({
    where: {
      role: 'parent',
      isActive: true,
      parentOfStudentId: studentId,
    },
    attributes: ['id'],
  })
  return parents.map((parent) => parent.id)
}

module.exports = {
  dispatchNotifications,
  dispatchNotificationsSafely,
  dispatchAudienceNotificationsSafely,
  dispatchToStudentAndParentsSafely,
  getAudienceUserIds,
  getParentRecipientIds,
}
