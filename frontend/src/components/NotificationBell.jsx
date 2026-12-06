import { useEffect, useState } from 'react'
import { Bell, CheckCheck, ExternalLink, X } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'
import { useAuth } from '../context/useAuth'

const dashboardPaths = {
  admin: '/admin',
  faculty: '/faculty',
  mentor: '/mentor',
  student: '/student',
  parent: '/parent',
}

function getErrorMessage(error) {
  return error.response?.data?.error || 'Unable to load notifications.'
}

function formatTime(value) {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toLocaleString()
}

export default function NotificationBell() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [isUpdating, setIsUpdating] = useState(false)

  useEffect(() => {
    let active = true
    const refresh = async () => {
      try {
        const { data } = await api.get('/notifications')
        if (!active) return
        setNotifications(data.notifications)
        setUnreadCount(data.unread_count)
        setErrorMessage('')
      } catch (error) {
        if (active) setErrorMessage(getErrorMessage(error))
      }
    }
    refresh()
    const timer = window.setInterval(refresh, 30000)
    return () => {
      active = false
      window.clearInterval(timer)
    }
  }, [])

  const markRead = async (notification) => {
    if (notification.is_read) return true
    setIsUpdating(true)
    setErrorMessage('')
    try {
      await api.patch(`/notifications/${notification.id}/read`)
      setNotifications((current) => current.map((item) => (
        item.id === notification.id ? { ...item, is_read: true } : item
      )))
      setUnreadCount((count) => Math.max(0, count - 1))
      return true
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
      return false
    } finally {
      setIsUpdating(false)
    }
  }

  const markAllRead = async () => {
    if (!unreadCount) return
    setIsUpdating(true)
    setErrorMessage('')
    try {
      await api.patch('/notifications/read-all')
      setNotifications((current) => current.map((item) => ({ ...item, is_read: true })))
      setUnreadCount(0)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsUpdating(false)
    }
  }

  const openNotification = async (notification) => {
    if (!(await markRead(notification))) return
    setIsOpen(false)
    navigate(dashboardPaths[user.role] || '/')
  }

  return (
    <div className="relative">
      <button
        type="button"
        aria-label={`Notifications${unreadCount ? `, ${unreadCount} unread` : ''}`}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="relative rounded-lg border border-slate-300 p-2 text-slate-700 hover:bg-slate-50"
      >
        <Bell size={19} aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -right-2 -top-2 min-w-5 rounded-full bg-red-600 px-1 text-center text-xs font-bold leading-5 text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <section
          aria-label="Notifications"
          className="absolute right-0 top-full z-50 mt-2 w-[min(24rem,calc(100vw-2rem))] overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl"
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
            <div>
              <h2 className="font-semibold text-slate-900">Notifications</h2>
              <p className="text-xs text-slate-500">{unreadCount} unread</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                title="Mark all as read"
                disabled={!unreadCount || isUpdating}
                onClick={markAllRead}
                className="rounded-md p-2 text-indigo-600 hover:bg-indigo-50 disabled:opacity-40"
              >
                <CheckCheck size={17} aria-hidden="true" />
                <span className="sr-only">Mark all as read</span>
              </button>
              <button
                type="button"
                aria-label="Close notifications"
                onClick={() => setIsOpen(false)}
                className="rounded-md p-2 text-slate-500 hover:bg-slate-100"
              >
                <X size={17} aria-hidden="true" />
              </button>
            </div>
          </div>
          {errorMessage && <p role="alert" className="border-b border-red-100 bg-red-50 px-4 py-2 text-xs text-red-700">{errorMessage}</p>}
          <div className="max-h-[28rem] overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-500">You’re all caught up.</p>
            ) : notifications.map((notification) => (
              <article
                key={notification.id}
                className={`border-b border-slate-100 px-4 py-3 last:border-0 ${notification.is_read ? 'bg-white' : 'bg-indigo-50/60'}`}
              >
                <div className="flex items-start gap-3">
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${notification.is_read ? 'bg-slate-300' : 'bg-indigo-600'}`} />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-slate-900">{notification.title}</p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-slate-600">{notification.message}</p>
                    <p className="mt-1 text-xs text-slate-400">{formatTime(notification.created_at)}</p>
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => openNotification(notification)}
                      className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                    >
                      View details <ExternalLink size={12} aria-hidden="true" />
                    </button>
                  </div>
                  {!notification.is_read && (
                    <button
                      type="button"
                      disabled={isUpdating}
                      onClick={() => markRead(notification)}
                      className="shrink-0 text-xs font-medium text-slate-500 hover:text-indigo-700 disabled:opacity-50"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  )
}
