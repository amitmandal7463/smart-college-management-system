import { useCallback, useEffect, useState } from 'react'
import api from '../api/axios'
import HolidayCalendar from './HolidayCalendar'
import downloadBlob from '../utils/downloadBlob'
import { useAuth } from '../context/useAuth'

const fieldClass =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100'

const emptyNotice = {
  title: '',
  description: '',
  category: '',
  priority: 'Normal',
  department_id: '',
  publish_date: '',
  expiry_date: '',
  attachment: null,
}

const emptyHoliday = { title: '', holiday_date: '', description: '', department_id: '' }
const emptyWork = { title: '', description: '', deadline: '', department_id: '', attachment: null }

function getErrorMessage(error) {
  return error.response?.data?.error || 'Request failed. Please try again.'
}

function formatDate(value) {
  if (!value) return '—'
  return new Date(value).toLocaleString()
}

function statusStyle(status) {
  if (status === 'Acknowledged') return 'bg-emerald-50 text-emerald-700'
  if (status === 'Overdue') return 'bg-red-50 text-red-700'
  return 'bg-amber-50 text-amber-700'
}

function dateTimeLocal(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 16)
}

async function fetchCommunications(canManage, isAdmin) {
  const requests = [
    api.get('/notices', { params: canManage ? { include_archived: true } : undefined }),
    api.get('/holidays'),
    api.get('/compulsory-works'),
  ]
  if (isAdmin) requests.push(api.get('/admin/departments'))
  const responses = await Promise.all(requests)
  return {
    notices: responses[0].data,
    holidays: responses[1].data,
    works: responses[2].data,
    departments: isAdmin ? responses[3].data : [],
  }
}

export default function CollegeCommunications() {
  const { user } = useAuth()
  const canManage = ['admin', 'faculty', 'mentor'].includes(user.role)
  const isAdmin = user.role === 'admin'
  const [notices, setNotices] = useState([])
  const [holidays, setHolidays] = useState([])
  const [works, setWorks] = useState([])
  const [departments, setDepartments] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [noticeForm, setNoticeForm] = useState(emptyNotice)
  const [noticeEditingId, setNoticeEditingId] = useState(null)
  const [holidayForm, setHolidayForm] = useState(emptyHoliday)
  const [workForm, setWorkForm] = useState(emptyWork)
  const [expandedWorkId, setExpandedWorkId] = useState(null)

  const loadData = useCallback(async () => {
    try {
      const data = await fetchCommunications(canManage, isAdmin)
      setNotices(data.notices)
      setHolidays(data.holidays)
      setWorks(data.works)
      setDepartments(data.departments)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }, [canManage, isAdmin])

  useEffect(() => {
    let active = true
    fetchCommunications(canManage, isAdmin)
      .then((data) => {
        if (!active) return
        setNotices(data.notices)
        setHolidays(data.holidays)
        setWorks(data.works)
        setDepartments(data.departments)
      })
      .catch((error) => {
        if (active) setErrorMessage(getErrorMessage(error))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })
    return () => {
      active = false
    }
  }, [canManage, isAdmin])

  const refresh = async () => {
    setErrorMessage('')
    setIsLoading(true)
    await loadData()
  }

  const saveNotice = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      const payload = new FormData()
      payload.append('title', noticeForm.title.trim())
      payload.append('description', noticeForm.description.trim())
      payload.append('category', noticeForm.category.trim())
      payload.append('priority', noticeForm.priority)
      payload.append('department_id', isAdmin ? noticeForm.department_id : String(user.department_id || ''))
      if (noticeForm.publish_date) payload.append('publish_date', noticeForm.publish_date)
      if (noticeForm.expiry_date !== undefined) payload.append('expiry_date', noticeForm.expiry_date)
      if (noticeForm.attachment) payload.append('attachment', noticeForm.attachment)

      if (noticeEditingId) {
        await api.put(`/notices/${noticeEditingId}`, payload)
        setSuccessMessage('Notice updated.')
      } else {
        await api.post('/notices', payload)
        setSuccessMessage('Notice published.')
      }
      setNoticeForm(emptyNotice)
      setNoticeEditingId(null)
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const editNotice = (notice) => {
    setNoticeEditingId(notice.id)
    setNoticeForm({
      title: notice.title,
      description: notice.description,
      category: notice.category,
      priority: notice.priority,
      department_id: notice.department_id ? String(notice.department_id) : '',
      publish_date: dateTimeLocal(notice.publish_date),
      expiry_date: dateTimeLocal(notice.expiry_date),
      attachment: null,
    })
    setErrorMessage('')
    setSuccessMessage('')
  }

  const updateNoticeArchive = async (notice) => {
    setIsSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await api.put(`/notices/${notice.id}`, { is_archived: !notice.is_archived })
      setSuccessMessage(notice.is_archived ? 'Notice restored.' : 'Notice archived.')
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const deleteNotice = async (notice) => {
    if (!window.confirm(`Delete "${notice.title}"?`)) return
    setIsSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await api.delete(`/notices/${notice.id}`)
      setSuccessMessage('Notice deleted.')
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const createHoliday = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await api.post('/holidays', {
        title: holidayForm.title.trim(),
        holiday_date: holidayForm.holiday_date,
        description: holidayForm.description.trim() || null,
        department_id: holidayForm.department_id ? Number(holidayForm.department_id) : null,
      })
      setHolidayForm(emptyHoliday)
      setSuccessMessage('Holiday added.')
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const deleteHoliday = async (holiday) => {
    if (!window.confirm(`Delete "${holiday.title}"?`)) return
    setIsSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await api.delete(`/holidays/${holiday.id}`)
      setSuccessMessage('Holiday deleted.')
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const createWork = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      const payload = new FormData()
      payload.append('title', workForm.title.trim())
      payload.append('description', workForm.description.trim())
      payload.append('deadline', workForm.deadline)
      payload.append('department_id', isAdmin ? workForm.department_id : String(user.department_id || ''))
      if (workForm.attachment) payload.append('attachment', workForm.attachment)
      await api.post('/compulsory-works', payload)
      setWorkForm(emptyWork)
      setSuccessMessage('Compulsory work created.')
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const acknowledgeWork = async (work) => {
    setIsSaving(true)
    setErrorMessage('')
    setSuccessMessage('')
    try {
      await api.post(`/compulsory-works/${work.id}/acknowledge`)
      setSuccessMessage('Work acknowledged.')
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const downloadAttachment = async (url, filename) => {
    setErrorMessage('')
    try {
      const { data } = await api.get(url, { responseType: 'blob' })
      downloadBlob(data, filename)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  return (
    <section className="mx-auto max-w-7xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">College communications</h2>
          <p className="mt-1 text-sm text-slate-600">Notices, holidays, and compulsory work in your authorized scope.</p>
        </div>
        <button type="button" onClick={refresh} disabled={isLoading} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50">
          Refresh
        </button>
      </div>

      {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{successMessage}</p>}
      {isLoading ? (
        <p role="status" className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">Loading communications…</p>
      ) : (
        <>
          <section className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">Notices</h3>
              <p className="text-sm text-slate-500">Current notices are filtered by your role and department.</p>
            </div>
            {canManage && (
              <form onSubmit={saveNotice} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
                <h4 className="font-semibold text-slate-900 md:col-span-2">{noticeEditingId ? 'Edit notice' : 'Publish a notice'}</h4>
                <label className="text-sm font-medium text-slate-700">Title<input required maxLength={200} className={fieldClass} value={noticeForm.title} onChange={(event) => setNoticeForm((form) => ({ ...form, title: event.target.value }))} /></label>
                <label className="text-sm font-medium text-slate-700">Category<input required maxLength={80} className={fieldClass} value={noticeForm.category} onChange={(event) => setNoticeForm((form) => ({ ...form, category: event.target.value }))} /></label>
                <label className="text-sm font-medium text-slate-700">Priority<select className={fieldClass} value={noticeForm.priority} onChange={(event) => setNoticeForm((form) => ({ ...form, priority: event.target.value }))}><option>Normal</option><option>Important</option><option>Urgent</option></select></label>
                {isAdmin && (
                  <label className="text-sm font-medium text-slate-700">Audience department<select className={fieldClass} value={noticeForm.department_id} onChange={(event) => setNoticeForm((form) => ({ ...form, department_id: event.target.value }))}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
                )}
                {noticeEditingId && (
                  <>
                    <label className="text-sm font-medium text-slate-700">Publish date<input type="datetime-local" className={fieldClass} value={noticeForm.publish_date} onChange={(event) => setNoticeForm((form) => ({ ...form, publish_date: event.target.value }))} /></label>
                    <label className="text-sm font-medium text-slate-700">Expiry date<input type="datetime-local" className={fieldClass} value={noticeForm.expiry_date} onChange={(event) => setNoticeForm((form) => ({ ...form, expiry_date: event.target.value }))} /></label>
                  </>
                )}
                <label className="text-sm font-medium text-slate-700 md:col-span-2">Description<textarea required rows={3} className={fieldClass} value={noticeForm.description} onChange={(event) => setNoticeForm((form) => ({ ...form, description: event.target.value }))} /></label>
                <label className="text-sm font-medium text-slate-700 md:col-span-2">Attachment (PDF/JPG/PNG, max 5 MB)<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className={`${fieldClass} file:mr-3 file:rounded-md file:border-0 file:bg-indigo-50 file:px-3 file:py-1 file:font-semibold file:text-indigo-700`} onChange={(event) => setNoticeForm((form) => ({ ...form, attachment: event.target.files?.[0] || null }))} /></label>
                <div className="flex gap-2 md:col-span-2">
                  <button type="submit" disabled={isSaving} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{isSaving ? 'Saving…' : noticeEditingId ? 'Save changes' : 'Publish notice'}</button>
                  {noticeEditingId && <button type="button" onClick={() => { setNoticeEditingId(null); setNoticeForm(emptyNotice) }} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>}
                </div>
              </form>
            )}
            {notices.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">No notices available.</p>
            ) : (
              <div className="grid gap-4 lg:grid-cols-2">
                {notices.map((notice) => (
                  <article key={notice.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div><h4 className="font-semibold text-slate-900">{notice.title}</h4><p className="mt-1 text-xs text-slate-500">{notice.category} · {formatDate(notice.publish_date)}</p></div>
                      <div className="flex gap-2"><span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{notice.priority}</span>{notice.is_archived && <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">Archived</span>}</div>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{notice.description}</p>
                    {notice.attachment_url && <button type="button" onClick={() => downloadAttachment(`/notices/${notice.id}/attachment`, `notice-${notice.id}`)} className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-800">Download attachment</button>}
                    {canManage && (
                      <div className="mt-4 flex flex-wrap gap-3 border-t border-slate-100 pt-3">
                        {(isAdmin || notice.created_by === user.id) && <button type="button" onClick={() => editNotice(notice)} className="text-sm font-medium text-indigo-600 hover:text-indigo-800">Edit</button>}
                        {(isAdmin || notice.created_by === user.id) && <button type="button" disabled={isSaving} onClick={() => updateNoticeArchive(notice)} className="text-sm font-medium text-amber-700 hover:text-amber-900">{notice.is_archived ? 'Restore' : 'Archive'}</button>}
                        {(isAdmin || notice.created_by === user.id) && <button type="button" disabled={isSaving} onClick={() => deleteNotice(notice)} className="text-sm font-medium text-red-600 hover:text-red-800">Delete</button>}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-4">
            <div><h3 className="text-lg font-semibold text-slate-900">Semester holidays</h3><p className="text-sm text-slate-500">Upcoming and past holiday dates for your audience.</p></div>
            {isAdmin && (
              <form onSubmit={createHoliday} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
                <h4 className="font-semibold text-slate-900 md:col-span-2">Add holiday</h4>
                <label className="text-sm font-medium text-slate-700">Title<input required maxLength={200} className={fieldClass} value={holidayForm.title} onChange={(event) => setHolidayForm((form) => ({ ...form, title: event.target.value }))} /></label>
                <label className="text-sm font-medium text-slate-700">Holiday date<input required type="date" className={fieldClass} value={holidayForm.holiday_date} onChange={(event) => setHolidayForm((form) => ({ ...form, holiday_date: event.target.value }))} /></label>
                <label className="text-sm font-medium text-slate-700">Department<select className={fieldClass} value={holidayForm.department_id} onChange={(event) => setHolidayForm((form) => ({ ...form, department_id: event.target.value }))}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>
                <label className="text-sm font-medium text-slate-700">Description<input className={fieldClass} value={holidayForm.description} onChange={(event) => setHolidayForm((form) => ({ ...form, description: event.target.value }))} /></label>
                <button type="submit" disabled={isSaving} className="w-fit rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{isSaving ? 'Saving…' : 'Add holiday'}</button>
              </form>
            )}
            <div className="grid min-w-0 items-start gap-4 lg:grid-cols-[minmax(16rem,0.85fr)_minmax(0,1.15fr)]">
              <HolidayCalendar holidays={holidays} />
              <div className="min-w-0">
                {holidays.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">No holidays scheduled.</p> : (
                  <div className="overflow-x-auto dark-scrollbar rounded-xl border border-slate-200 bg-white shadow-sm">
                    <table className="w-full min-w-[560px] text-left text-sm">
                      <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-5 py-3">Date</th><th className="px-5 py-3">Holiday</th><th className="px-5 py-3">Audience</th>{isAdmin && <th className="px-5 py-3 text-right">Action</th>}</tr></thead>
                      <tbody className="divide-y divide-slate-100">{holidays.map((holiday) => <tr key={holiday.id}><td className="px-5 py-3 font-medium text-slate-900">{holiday.holiday_date}</td><td className="px-5 py-3"><span className="font-medium text-slate-900">{holiday.title}</span>{holiday.description && <span className="block text-xs text-slate-500">{holiday.description}</span>}</td><td className="px-5 py-3 text-slate-600">{holiday.department?.name || 'All departments'}</td>{isAdmin && <td className="px-5 py-3 text-right"><button type="button" disabled={isSaving} onClick={() => deleteHoliday(holiday)} className="font-medium text-red-600 hover:text-red-800">Delete</button></td>}</tr>)}</tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </section>

          <section className="space-y-4">
            <div><h3 className="text-lg font-semibold text-slate-900">Compulsory work</h3><p className="text-sm text-slate-500">Track deadlines and acknowledgments for required work.</p></div>
            {canManage && (
              <form onSubmit={createWork} className="grid gap-3 rounded-xl border border-slate-200 bg-white p-5 shadow-sm md:grid-cols-2">
                <h4 className="font-semibold text-slate-900 md:col-span-2">Create compulsory work</h4>
                <label className="text-sm font-medium text-slate-700">Title<input required maxLength={200} className={fieldClass} value={workForm.title} onChange={(event) => setWorkForm((form) => ({ ...form, title: event.target.value }))} /></label>
                <label className="text-sm font-medium text-slate-700">Deadline<input required type="datetime-local" className={fieldClass} value={workForm.deadline} onChange={(event) => setWorkForm((form) => ({ ...form, deadline: event.target.value }))} /></label>
                {isAdmin && <label className="text-sm font-medium text-slate-700">Audience department<select className={fieldClass} value={workForm.department_id} onChange={(event) => setWorkForm((form) => ({ ...form, department_id: event.target.value }))}><option value="">All departments</option>{departments.map((department) => <option key={department.id} value={department.id}>{department.name}</option>)}</select></label>}
                <label className="text-sm font-medium text-slate-700 md:col-span-2">Description<textarea required rows={3} className={fieldClass} value={workForm.description} onChange={(event) => setWorkForm((form) => ({ ...form, description: event.target.value }))} /></label>
                <label className="text-sm font-medium text-slate-700 md:col-span-2">Attachment (optional, max 5 MB)<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className={fieldClass} onChange={(event) => setWorkForm((form) => ({ ...form, attachment: event.target.files?.[0] || null }))} /></label>
                <button type="submit" disabled={isSaving} className="w-fit rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{isSaving ? 'Saving…' : 'Create work'}</button>
              </form>
            )}
            {works.length === 0 ? <p className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-sm text-slate-500">No compulsory work available.</p> : (
              <div className="space-y-3">
                {works.map((work) => {
                  const status = work.acknowledgment?.status
                  const summary = work.acknowledgment_progress?.summary
                  const progress = work.acknowledgment_progress?.students || []
                  return (
                    <article key={work.id} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div><h4 className="font-semibold text-slate-900">{work.title}</h4><p className="mt-1 text-sm text-slate-500">Due {formatDate(work.deadline)} · {work.department?.name || 'All departments'}</p></div>
                        {status ? <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(status)}`}>{status}</span> : summary && <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-700">{summary.acknowledged}/{summary.total_students} acknowledged</span>}
                      </div>
                      <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{work.description}</p>
                      {work.attachment_url && <button type="button" onClick={() => downloadAttachment(`/compulsory-works/${work.id}/attachment`, `compulsory-work-${work.id}`)} className="mt-3 text-sm font-medium text-indigo-600 hover:text-indigo-800">Download attachment</button>}
                      {status !== undefined && status !== 'Acknowledged' && user.role === 'student' && <button type="button" disabled={isSaving} onClick={() => acknowledgeWork(work)} className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">Acknowledge</button>}
                      {summary && <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-3 text-sm text-slate-600"><span>Pending: {summary.pending}</span><span>Overdue: {summary.overdue}</span><button type="button" onClick={() => setExpandedWorkId(expandedWorkId === work.id ? null : work.id)} className="font-medium text-indigo-600 hover:text-indigo-800">{expandedWorkId === work.id ? 'Hide students' : 'View student status'}</button></div>}
                      {summary && expandedWorkId === work.id && <div className="mt-3 overflow-x-auto dark-scrollbar"><table className="w-full min-w-[460px] text-left text-sm"><thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-3 py-2">Student</th><th className="px-3 py-2">Roll number</th><th className="px-3 py-2">Status</th></tr></thead><tbody className="divide-y divide-slate-100">{progress.map((student) => <tr key={student.id}><td className="px-3 py-2">{student.name}</td><td className="px-3 py-2">{student.roll_number || '—'}</td><td className="px-3 py-2"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusStyle(student.status)}`}>{student.status}</span></td></tr>)}</tbody></table></div>}
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </>
      )}
    </section>
  )
}
