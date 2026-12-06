import { useCallback, useEffect, useMemo, useState } from 'react'
import api from '../../api/axios'
import AppealReview from '../../components/AppealReview'
import AdminExamManagement from '../../components/AdminExamManagement'
import CollegeCommunications from '../../components/CollegeCommunications'
import DispatchLogs from '../../components/DispatchLogs'
import NotificationBell from '../../components/NotificationBell'
import AccountSecurity from '../../components/AccountSecurity'
import { useAuth } from '../../context/useAuth'

const initialForms = {
  departments: { name: '', code: '' },
  subjects: { name: '', code: '', department_id: '', faculty_id: '' },
  users: {
    name: '',
    email: '',
    phone: '',
    role: 'student',
    password: '',
    roll_number: '',
    department_id: '',
    section: '',
    parent_of_student_id: '',
    is_active: true,
  },
}

const apiPaths = {
  departments: '/admin/departments',
  subjects: '/admin/subjects',
  users: '/admin/users',
}
const sections = [...Object.keys(apiPaths), 'appeals']

const inputClass =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-4 focus:ring-indigo-100'

function getErrorMessage(error) {
  return error.response?.data?.error || 'Request failed. Please try again.'
}

export default function AdminDashboard() {
  const { logout } = useAuth()
  const [activeSection, setActiveSection] = useState('departments')
  const [records, setRecords] = useState({ departments: [], subjects: [], users: [] })
  const [form, setForm] = useState(initialForms.departments)
  const [editingId, setEditingId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [notice, setNotice] = useState('')

  const fetchRecords = useCallback(async () => {
    const [departments, subjects, users] = await Promise.all([
      api.get(apiPaths.departments),
      api.get(apiPaths.subjects),
      api.get(apiPaths.users),
    ])
    return {
      departments: departments.data,
      subjects: subjects.data,
      users: users.data,
    }
  }, [])

  const loadRecords = useCallback(async () => {
    try {
      setRecords(await fetchRecords())
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }, [fetchRecords])

  useEffect(() => {
    let active = true
    fetchRecords()
      .then((data) => {
        if (active) setRecords(data)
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
  }, [fetchRecords])

  const activeStudents = useMemo(
    () => records.users.filter((record) => record.role === 'student' && record.is_active),
    [records.users],
  )
  const activeFaculty = useMemo(
    () => records.users.filter((record) => record.role === 'faculty' && record.is_active),
    [records.users],
  )

  const selectSection = (section) => {
    setActiveSection(section)
    setForm(initialForms[section] || initialForms.departments)
    setEditingId(null)
    setNotice('')
    setErrorMessage('')
  }

  const setField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }))
  }

  const handleRoleChange = (role) => {
    setForm((current) => ({
      ...current,
      role,
      roll_number: role === 'student' ? current.roll_number : '',
      parent_of_student_id: role === 'parent' ? current.parent_of_student_id : '',
    }))
  }

  const startEditing = (record) => {
    setEditingId(record.id)
    if (activeSection === 'departments') {
      setForm({ name: record.name, code: record.code })
    } else if (activeSection === 'subjects') {
      setForm({
        name: record.name,
        code: record.code,
        department_id: String(record.department_id),
        faculty_id: String(record.faculty_id),
      })
    } else {
      setForm({
        name: record.name,
        email: record.email,
        phone: record.phone || '',
        role: record.role,
        password: '',
        roll_number: record.roll_number || '',
        department_id: record.department_id ? String(record.department_id) : '',
        section: record.section || '',
        parent_of_student_id: record.parent_of_student_id
          ? String(record.parent_of_student_id)
          : '',
        is_active: record.is_active,
      })
    }
    setNotice('')
    setErrorMessage('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const buildPayload = () => {
    if (activeSection === 'departments') {
      return { name: form.name.trim(), code: form.code.trim() }
    }
    if (activeSection === 'subjects') {
      return {
        name: form.name.trim(),
        code: form.code.trim(),
        department_id: Number(form.department_id),
        faculty_id: Number(form.faculty_id),
      }
    }

    const payload = {
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim() || null,
      role: form.role,
      department_id: form.department_id ? Number(form.department_id) : null,
      section: form.section.trim() || null,
      roll_number: form.role === 'student' ? form.roll_number.trim() || null : null,
      parent_of_student_id:
        form.role === 'parent' && form.parent_of_student_id
          ? Number(form.parent_of_student_id)
          : null,
    }
    if (editingId) {
      payload.is_active = form.is_active
      if (form.password) payload.password = form.password
    } else {
      payload.password = form.password
    }
    return payload
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setIsSaving(true)
    setErrorMessage('')
    setNotice('')
    try {
      const path = apiPaths[activeSection]
      const payload = buildPayload()
      if (editingId) {
        await api.put(`${path}/${editingId}`, payload)
        setNotice(`${activeSection.slice(0, -1)} updated.`)
      } else {
        await api.post(path, payload)
        setNotice(`${activeSection.slice(0, -1)} created.`)
      }
      setEditingId(null)
      setForm(initialForms[activeSection])
      setIsLoading(true)
      await loadRecords()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async (record) => {
    const label = record.name || record.email || record.code
    const action = activeSection === 'users' ? 'deactivate' : 'delete'
    if (!window.confirm(`Are you sure you want to ${action} ${label}?`)) return

    setErrorMessage('')
    setNotice('')
    try {
      await api.delete(`${apiPaths[activeSection]}/${record.id}`)
      setNotice(
        activeSection === 'users'
          ? `${label} deactivated.`
          : `${label} deleted.`,
      )
      if (editingId === record.id) {
        setEditingId(null)
        setForm(initialForms[activeSection])
      }
      setIsLoading(true)
      await loadRecords()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  const toggleUserActive = async (record) => {
    setErrorMessage('')
    setNotice('')
    try {
      await api.put(`${apiPaths.users}/${record.id}`, { is_active: !record.is_active })
      setNotice(`${record.name} ${record.is_active ? 'deactivated' : 'activated'}.`)
      setIsLoading(true)
      await loadRecords()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  const resetForm = () => {
    setEditingId(null)
    setForm(initialForms[activeSection])
    setErrorMessage('')
  }

  const refreshRecords = () => {
    setErrorMessage('')
    setIsLoading(true)
    loadRecords()
  }

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-5 py-4 sm:px-8">
          <div>
            <p className="text-sm font-semibold text-indigo-600">Smart College</p>
            <h1 className="text-xl font-bold text-slate-900">Admin management</h1>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <AccountSecurity />
            <button
              type="button"
              onClick={logout}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Sign out
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 py-8 sm:px-8">
        <nav aria-label="Admin sections" className="mb-6 flex flex-wrap gap-2">
          {sections.map((section) => (
            <button
              key={section}
              type="button"
              onClick={() => selectSection(section)}
              aria-current={activeSection === section ? 'page' : undefined}
              className={`rounded-lg px-4 py-2 text-sm font-semibold capitalize transition ${
                activeSection === section
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
              }`}
            >
              {section}
            </button>
          ))}
        </nav>

        {errorMessage && (
          <p role="alert" className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {errorMessage}
          </p>
        )}
        {notice && (
          <p role="status" className="mb-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
            {notice}
          </p>
        )}

        {activeSection === 'appeals' ? <AppealReview /> : (
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(280px,360px)_1fr]">
          <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold capitalize text-slate-900">
                {editingId ? 'Edit' : 'Add'} {activeSection.slice(0, -1)}
              </h2>
              {editingId && (
                <button type="button" onClick={resetForm} className="text-sm font-medium text-slate-500 hover:text-slate-800">
                  Cancel
                </button>
              )}
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              {activeSection === 'departments' && (
                <>
                  <label className="block text-sm font-medium text-slate-700">
                    Department name
                    <input className={inputClass} required maxLength={120} value={form.name} onChange={(event) => setField('name', event.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Code
                    <input className={inputClass} required maxLength={20} value={form.code} onChange={(event) => setField('code', event.target.value)} />
                  </label>
                </>
              )}

              {activeSection === 'subjects' && (
                <>
                  <label className="block text-sm font-medium text-slate-700">
                    Subject name
                    <input className={inputClass} required maxLength={150} value={form.name} onChange={(event) => setField('name', event.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Subject code
                    <input className={inputClass} required maxLength={30} value={form.code} onChange={(event) => setField('code', event.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Department
                    <select className={inputClass} required value={form.department_id} onChange={(event) => setField('department_id', event.target.value)}>
                      <option value="">Select department</option>
                      {records.departments.map((department) => (
                        <option key={department.id} value={department.id}>{department.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Faculty
                    <select className={inputClass} required value={form.faculty_id} onChange={(event) => setField('faculty_id', event.target.value)}>
                      <option value="">Select faculty</option>
                      {activeFaculty.map((faculty) => (
                        <option key={faculty.id} value={faculty.id}>{faculty.name}</option>
                      ))}
                    </select>
                  </label>
                </>
              )}

              {activeSection === 'users' && (
                <>
                  <label className="block text-sm font-medium text-slate-700">
                    Full name
                    <input className={inputClass} required maxLength={150} value={form.name} onChange={(event) => setField('name', event.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Email
                    <input className={inputClass} required type="email" maxLength={255} value={form.email} onChange={(event) => setField('email', event.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Phone
                    <input className={inputClass} maxLength={30} value={form.phone} onChange={(event) => setField('phone', event.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Role
                    <select className={inputClass} required value={form.role} onChange={(event) => handleRoleChange(event.target.value)}>
                      {['admin', 'faculty', 'mentor', 'student', 'parent'].map((role) => (
                        <option key={role} value={role}>{role}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    {editingId ? 'New password (optional)' : 'Password'}
                    <input className={inputClass} required={!editingId} type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={(event) => setField('password', event.target.value)} />
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Department
                    <select className={inputClass} value={form.department_id} onChange={(event) => setField('department_id', event.target.value)}>
                      <option value="">No department</option>
                      {records.departments.map((department) => (
                        <option key={department.id} value={department.id}>{department.name}</option>
                      ))}
                    </select>
                  </label>
                  {form.role === 'student' && (
                    <label className="block text-sm font-medium text-slate-700">
                      Roll number
                      <input className={inputClass} required maxLength={30} value={form.roll_number} onChange={(event) => setField('roll_number', event.target.value)} />
                    </label>
                  )}
                  {form.role === 'parent' && (
                    <label className="block text-sm font-medium text-slate-700">
                      Linked student
                      <select className={inputClass} required value={form.parent_of_student_id} onChange={(event) => setField('parent_of_student_id', event.target.value)}>
                        <option value="">Select student</option>
                        {activeStudents.map((student) => (
                          <option key={student.id} value={student.id}>
                            {student.roll_number} — {student.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {['student', 'faculty', 'mentor'].includes(form.role) && (
                    <label className="block text-sm font-medium text-slate-700">
                      Section
                      <input className={inputClass} maxLength={20} value={form.section} onChange={(event) => setField('section', event.target.value)} />
                    </label>
                  )}
                </>
              )}

              <button
                type="submit"
                disabled={isSaving}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSaving ? 'Saving…' : editingId ? 'Save changes' : `Create ${activeSection.slice(0, -1)}`}
              </button>
            </form>
          </section>

          <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-semibold capitalize text-slate-900">{activeSection}</h2>
              <button type="button" onClick={refreshRecords} disabled={isLoading} className="text-sm font-medium text-indigo-600 hover:text-indigo-700 disabled:opacity-50">
                Refresh
              </button>
            </div>

            {isLoading ? (
              <p role="status" className="py-8 text-center text-sm text-slate-500">Loading records…</p>
            ) : records[activeSection].length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No {activeSection} found.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
                      {activeSection === 'departments' && <><th className="px-3 py-3">Name</th><th className="px-3 py-3">Code</th></>}
                      {activeSection === 'subjects' && <><th className="px-3 py-3">Subject</th><th className="px-3 py-3">Code</th><th className="px-3 py-3">Department</th><th className="px-3 py-3">Faculty</th></>}
                      {activeSection === 'users' && <><th className="px-3 py-3">User</th><th className="px-3 py-3">Role</th><th className="px-3 py-3">Department / roll</th><th className="px-3 py-3">Status</th></>}
                      <th className="px-3 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {records[activeSection].map((record) => (
                      <tr key={record.id} className="text-slate-700">
                        {activeSection === 'departments' && <><td className="px-3 py-3 font-medium text-slate-900">{record.name}</td><td className="px-3 py-3">{record.code}</td></>}
                        {activeSection === 'subjects' && <><td className="px-3 py-3 font-medium text-slate-900">{record.name}</td><td className="px-3 py-3">{record.code}</td><td className="px-3 py-3">{record.department?.name}</td><td className="px-3 py-3">{record.faculty?.name}</td></>}
                        {activeSection === 'users' && <><td className="px-3 py-3"><span className="block font-medium text-slate-900">{record.name}</span><span className="text-xs text-slate-500">{record.email}</span></td><td className="px-3 py-3 capitalize">{record.role}</td><td className="px-3 py-3">{record.department_id ? records.departments.find((item) => item.id === record.department_id)?.code : '—'}{record.roll_number ? ` / ${record.roll_number}` : ''}</td><td className="px-3 py-3"><span className={`rounded-full px-2 py-1 text-xs font-medium ${record.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'}`}>{record.is_active ? 'Active' : 'Inactive'}</span></td></>}
                        <td className="px-3 py-3">
                          <div className="flex justify-end gap-3">
                            <button type="button" onClick={() => startEditing(record)} className="font-medium text-indigo-600 hover:text-indigo-800">Edit</button>
                            {activeSection === 'users' ? (
                              <button type="button" onClick={() => toggleUserActive(record)} className="font-medium text-amber-700 hover:text-amber-900">
                                {record.is_active ? 'Deactivate' : 'Activate'}
                              </button>
                            ) : (
                              <button type="button" onClick={() => handleDelete(record)} className="font-medium text-red-600 hover:text-red-800">Delete</button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
        )}
      </div>
      <div className="px-5 pb-8 sm:px-8">
        <DispatchLogs />
      </div>
      <div className="px-5 pb-8 sm:px-8">
        <AdminExamManagement />
      </div>
      <div className="px-5 pb-8 sm:px-8">
        <CollegeCommunications />
      </div>
    </main>
  )
}
