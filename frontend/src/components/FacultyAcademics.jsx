import { useCallback, useEffect, useState } from 'react'
import api from '../api/axios'
import downloadBlob from '../utils/downloadBlob'

const fieldClass =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100'

function getErrorMessage(error) {
  return error.response?.data?.error || 'Request failed. Please try again.'
}

function today() {
  return new Date().toISOString().slice(0, 10)
}

export default function FacultyAcademics() {
  const [subjects, setSubjects] = useState([])
  const [subjectId, setSubjectId] = useState('')
  const [students, setStudents] = useState([])
  const [marks, setMarks] = useState([])
  const [sheets, setSheets] = useState([])
  const [examTerm, setExamTerm] = useState('Midterm 1')
  const [markForm, setMarkForm] = useState({ student_id: '', marks_obtained: '', max_marks: '' })
  const [editingMarkId, setEditingMarkId] = useState(null)
  const [sheetForm, setSheetForm] = useState({
    student_id: '',
    exam_date: today(),
    exam_status: 'Present',
    overall_attendance_pct: '100',
    attachment: null,
  })
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadSubjectData = useCallback(async () => {
    if (!subjectId) {
      setStudents([])
      setMarks([])
      setSheets([])
      return
    }
    setIsLoading(true)
    setErrorMessage('')
    try {
      const [studentResponse, markResponse, sheetResponse] = await Promise.all([
        api.get(`/midterm-marks/subjects/${subjectId}/students`),
        api.get(`/midterm-marks/subjects/${subjectId}`),
        api.get('/exam-sheets', { params: { subject_id: subjectId } }),
      ])
      setStudents(studentResponse.data)
      setMarks(markResponse.data)
      setSheets(sheetResponse.data)
      setMarkForm((form) => ({
        ...form,
        student_id: studentResponse.data.some((student) => String(student.id) === form.student_id)
          ? form.student_id
          : String(studentResponse.data[0]?.id || ''),
      }))
      setSheetForm((form) => ({
        ...form,
        student_id: studentResponse.data.some((student) => String(student.id) === form.student_id)
          ? form.student_id
          : String(studentResponse.data[0]?.id || ''),
      }))
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }, [subjectId])

  useEffect(() => {
    let active = true
    api.get('/attendance/faculty/subjects')
      .then(({ data }) => {
        if (active) {
          setSubjects(data)
          setIsLoading(Boolean(data[0]))
          setSubjectId(String(data[0]?.id || ''))
        }
      })
      .catch((error) => {
        if (active) {
          setErrorMessage(getErrorMessage(error))
          setIsLoading(false)
        }
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    if (subjectId) {
      Promise.all([
        api.get(`/midterm-marks/subjects/${subjectId}/students`),
        api.get(`/midterm-marks/subjects/${subjectId}`),
        api.get('/exam-sheets', { params: { subject_id: subjectId } }),
      ])
        .then(([studentResponse, markResponse, sheetResponse]) => {
          if (!active) return
          setStudents(studentResponse.data)
          setMarks(markResponse.data)
          setSheets(sheetResponse.data)
          setMarkForm((form) => ({
            ...form,
            student_id: studentResponse.data.some((student) => String(student.id) === form.student_id)
              ? form.student_id
              : String(studentResponse.data[0]?.id || ''),
          }))
          setSheetForm((form) => ({
            ...form,
            student_id: studentResponse.data.some((student) => String(student.id) === form.student_id)
              ? form.student_id
              : String(studentResponse.data[0]?.id || ''),
          }))
        })
        .catch((error) => {
          if (active) setErrorMessage(getErrorMessage(error))
        })
        .finally(() => {
          if (active) setIsLoading(false)
        })
    }
    return () => {
      active = false
    }
  }, [subjectId])

  const refresh = async () => {
    await loadSubjectData()
  }

  const saveMark = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    setIsSaving(true)
    const payload = {
      student_id: Number(markForm.student_id),
      subject_id: Number(subjectId),
      exam_term: examTerm.trim(),
      marks_obtained: markForm.marks_obtained,
      max_marks: markForm.max_marks,
    }
    try {
      if (editingMarkId) {
        await api.put(`/midterm-marks/${editingMarkId}`, {
          marks_obtained: payload.marks_obtained,
          max_marks: payload.max_marks,
        })
        setSuccessMessage('Midterm marks updated.')
      } else {
        await api.post('/midterm-marks', payload)
        setSuccessMessage('Midterm marks saved.')
      }
      setEditingMarkId(null)
      setMarkForm((form) => ({ ...form, marks_obtained: '', max_marks: '' }))
      await loadSubjectData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const editMark = (mark) => {
    setSubjectId(String(mark.subject_id))
    setExamTerm(mark.exam_term)
    setEditingMarkId(mark.id)
    setMarkForm({
      student_id: String(mark.student_id),
      marks_obtained: String(mark.marks_obtained),
      max_marks: String(mark.max_marks),
    })
    setErrorMessage('')
    setSuccessMessage('')
  }

  const uploadSheet = async (event) => {
    event.preventDefault()
    if (!sheetForm.attachment) {
      setErrorMessage('Select a PDF, JPG, or PNG exam sheet.')
      return
    }
    if (sheetForm.attachment.size > 5 * 1024 * 1024) {
      setErrorMessage('Exam sheet must be no larger than 5 MB.')
      return
    }
    setErrorMessage('')
    setSuccessMessage('')
    setIsSaving(true)
    const payload = new FormData()
    payload.append('student_id', sheetForm.student_id)
    payload.append('subject_id', subjectId)
    payload.append('exam_term', examTerm.trim())
    payload.append('exam_date', sheetForm.exam_date)
    payload.append('exam_status', sheetForm.exam_status)
    payload.append('overall_attendance_pct', sheetForm.overall_attendance_pct)
    payload.append('attachment', sheetForm.attachment)
    try {
      await api.post('/exam-sheets', payload)
      setSheetForm((form) => ({ ...form, attachment: null }))
      setSuccessMessage('Exam sheet uploaded.')
      await loadSubjectData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const deleteSheet = async (sheet) => {
    if (!window.confirm(`Delete the ${sheet.exam_term} sheet for ${sheet.student?.name}?`)) return
    setErrorMessage('')
    setSuccessMessage('')
    setIsSaving(true)
    try {
      await api.delete(`/exam-sheets/${sheet.id}`)
      setSuccessMessage('Exam sheet deleted.')
      await loadSubjectData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const downloadSheet = async (sheet) => {
    try {
      const { data } = await api.get(sheet.attachment_url, { responseType: 'blob' })
      downloadBlob(data, `exam-sheet-${sheet.id}`)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  return (
    <section className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Midterm academics</h2>
          <p className="mt-1 text-sm text-slate-600">Enter subject marks and manage student exam sheets.</p>
        </div>
        <button type="button" onClick={refresh} disabled={isLoading || !subjectId} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">Refresh</button>
      </div>
      {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{successMessage}</p>}

      <div className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Assigned subject
          <select className={fieldClass} value={subjectId} onChange={(event) => { setIsLoading(Boolean(event.target.value)); setStudents([]); setMarks([]); setSheets([]); setSubjectId(event.target.value); setEditingMarkId(null) }}>
            <option value="">Select subject</option>
            {subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} — {subject.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Exam term
          <input required maxLength={60} className={fieldClass} value={examTerm} onChange={(event) => setExamTerm(event.target.value)} />
        </label>
      </div>

      <form onSubmit={saveMark} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <h3 className="font-semibold text-slate-900 sm:col-span-2 lg:col-span-4">{editingMarkId ? 'Update midterm marks' : 'Enter midterm marks'}</h3>
        <label className="text-sm font-medium text-slate-700">Student
          <select required disabled={!students.length} className={fieldClass} value={markForm.student_id} onChange={(event) => setMarkForm((form) => ({ ...form, student_id: event.target.value }))}>
            <option value="">Select student</option>
            {students.map((student) => <option key={student.id} value={student.id}>{student.roll_number} — {student.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Marks obtained
          <input required type="number" min="0" step="0.01" className={fieldClass} value={markForm.marks_obtained} onChange={(event) => setMarkForm((form) => ({ ...form, marks_obtained: event.target.value }))} />
        </label>
        <label className="text-sm font-medium text-slate-700">Maximum marks
          <input required type="number" min="0.01" step="0.01" className={fieldClass} value={markForm.max_marks} onChange={(event) => setMarkForm((form) => ({ ...form, max_marks: event.target.value }))} />
        </label>
        <div className="flex items-end gap-2">
          <button type="submit" disabled={isSaving || !subjectId || !students.length} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{isSaving ? 'Saving…' : editingMarkId ? 'Update marks' : 'Save marks'}</button>
          {editingMarkId && <button type="button" onClick={() => { setEditingMarkId(null); setMarkForm((form) => ({ ...form, marks_obtained: '', max_marks: '' })) }} className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-700">Cancel</button>}
        </div>
      </form>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4"><h3 className="font-semibold text-slate-900">Recorded marks</h3></div>
        {isLoading ? <p role="status" className="p-6 text-sm text-slate-500">Loading marks…</p> : marks.length === 0 ? <p className="p-6 text-sm text-slate-500">No marks recorded for this subject yet.</p> : (
          <table className="w-full min-w-[620px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Term</th><th className="px-4 py-3">Marks</th><th className="px-4 py-3">Percent</th><th className="px-4 py-3">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{marks.map((mark) => <tr key={mark.id}><td className="px-4 py-3">{mark.student?.roll_number} — {mark.student?.name}</td><td className="px-4 py-3">{mark.exam_term}</td><td className="px-4 py-3">{mark.marks_obtained} / {mark.max_marks}</td><td className="px-4 py-3">{mark.percentage}%</td><td className="px-4 py-3"><button type="button" onClick={() => editMark(mark)} className="font-medium text-indigo-600 hover:text-indigo-800">Edit</button></td></tr>)}</tbody>
          </table>
        )}
      </section>

      <form onSubmit={uploadSheet} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <h3 className="font-semibold text-slate-900 sm:col-span-2 lg:col-span-3">Upload student exam sheet</h3>
        <label className="text-sm font-medium text-slate-700">Student
          <select required className={fieldClass} value={sheetForm.student_id} onChange={(event) => setSheetForm((form) => ({ ...form, student_id: event.target.value }))}>
            <option value="">Select student</option>
            {students.map((student) => <option key={student.id} value={student.id}>{student.roll_number} — {student.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Exam date<input required type="date" className={fieldClass} value={sheetForm.exam_date} onChange={(event) => setSheetForm((form) => ({ ...form, exam_date: event.target.value }))} /></label>
        <label className="text-sm font-medium text-slate-700">Exam status<select className={fieldClass} value={sheetForm.exam_status} onChange={(event) => setSheetForm((form) => ({ ...form, exam_status: event.target.value }))}><option>Present</option><option>Absent</option></select></label>
        <label className="text-sm font-medium text-slate-700">Overall attendance (%)<input required type="number" min="0" max="100" step="0.01" className={fieldClass} value={sheetForm.overall_attendance_pct} onChange={(event) => setSheetForm((form) => ({ ...form, overall_attendance_pct: event.target.value }))} /></label>
        <label className="text-sm font-medium text-slate-700">Sheet file (PDF/JPG/PNG, max 5 MB)<input required type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className={fieldClass} onChange={(event) => setSheetForm((form) => ({ ...form, attachment: event.target.files?.[0] || null }))} /></label>
        <button type="submit" disabled={isSaving || !subjectId || !students.length} className="w-fit self-end rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{isSaving ? 'Uploading…' : 'Upload sheet'}</button>
      </form>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4"><h3 className="font-semibold text-slate-900">Uploaded exam sheets</h3></div>
        {sheets.length === 0 ? <p className="p-6 text-sm text-slate-500">No exam sheets uploaded for this subject.</p> : (
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Term / date</th><th className="px-4 py-3">Status</th><th className="px-4 py-3">File</th><th className="px-4 py-3">Action</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{sheets.map((sheet) => <tr key={sheet.id}><td className="px-4 py-3">{sheet.student?.roll_number} — {sheet.student?.name}</td><td className="px-4 py-3">{sheet.exam_term} · {sheet.exam_date}</td><td className="px-4 py-3">{sheet.exam_status} · {sheet.overall_attendance_pct}% attendance</td><td className="px-4 py-3">{sheet.attachment_url ? <button type="button" onClick={() => downloadSheet(sheet)} className="font-medium text-indigo-600 hover:text-indigo-800">Download</button> : '—'}</td><td className="px-4 py-3"><button type="button" disabled={isSaving} onClick={() => deleteSheet(sheet)} className="font-medium text-red-600 hover:text-red-800 disabled:opacity-50">Delete</button></td></tr>)}</tbody>
          </table>
        )}
      </section>
    </section>
  )
}
