import { useCallback, useEffect, useState } from 'react'
import api from '../api/axios'
import downloadBlob from '../utils/downloadBlob'

const fieldClass =
  'mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100'

const emptyForm = {
  exam_name: '',
  exam_date: '',
  shift: 'Morning',
  building: '',
  room_no: '',
  subject_id: '',
  assignments: '',
}

function getErrorMessage(error) {
  return error.response?.data?.error || 'Request failed. Please try again.'
}

async function fetchAdminExamData() {
  const [subjectResponse, markResponse, sheetResponse, seatingResponse] = await Promise.all([
    api.get('/admin/subjects'),
    api.get('/midterm-marks'),
    api.get('/exam-sheets'),
    api.get('/exam-seatings'),
  ])
  return {
    subjects: subjectResponse.data,
    marks: markResponse.data,
    sheets: sheetResponse.data,
    seatings: seatingResponse.data,
  }
}

export default function AdminExamManagement() {
  const [subjects, setSubjects] = useState([])
  const [marks, setMarks] = useState([])
  const [sheets, setSheets] = useState([])
  const [seatings, setSeatings] = useState([])
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')

  const loadData = useCallback(async () => {
    setErrorMessage('')
    try {
      const data = await fetchAdminExamData()
      setSubjects(data.subjects)
      setMarks(data.marks)
      setSheets(data.sheets)
      setSeatings(data.seatings)
      setForm((current) => ({
        ...current,
        subject_id: current.subject_id || String(data.subjects[0]?.id || ''),
      }))
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    fetchAdminExamData()
      .then((data) => {
        if (!active) return
        setSubjects(data.subjects)
        setMarks(data.marks)
        setSheets(data.sheets)
        setSeatings(data.seatings)
        setForm((current) => ({
          ...current,
          subject_id: current.subject_id || String(data.subjects[0]?.id || ''),
        }))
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
  }, [])

  const refresh = async () => {
    setIsLoading(true)
    await loadData()
  }

  const resetForm = () => {
    setEditingId(null)
    setForm((current) => ({ ...emptyForm, subject_id: current.subject_id }))
  }

  const saveSeating = async (event) => {
    event.preventDefault()
    const assignments = form.assignments
      .split(/\r?\n/)
      .map((line) => line.split(/[,\t]/).map((value) => value.trim()))
      .filter((parts) => parts.some(Boolean))
      .map(([roll_number, seat_number]) => ({ roll_number, seat_number }))
    if (assignments.length === 0 || assignments.some((item) => !item.roll_number || !item.seat_number)) {
      setErrorMessage('Enter each assignment as roll number, seat number on a separate line.')
      return
    }
    if (editingId && assignments.length !== 1) {
      setErrorMessage('Edit one student assignment at a time.')
      return
    }

    const payload = {
      exam_name: form.exam_name.trim(),
      exam_date: form.exam_date,
      shift: form.shift.trim(),
      building: form.building.trim(),
      room_no: form.room_no.trim(),
      subject_id: Number(form.subject_id),
      assignments,
    }
    setErrorMessage('')
    setSuccessMessage('')
    setIsSaving(true)
    try {
      if (editingId) {
        await api.put(`/exam-seatings/${editingId}`, payload)
        setSuccessMessage('Exam seating updated.')
      } else {
        await api.post(
          assignments.length === 1 ? '/exam-seatings' : '/exam-seatings/bulk',
          payload,
        )
        setSuccessMessage(assignments.length === 1 ? 'Exam seating assigned.' : `${assignments.length} seats assigned.`)
      }
      resetForm()
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const editSeating = (seating) => {
    setEditingId(seating.id)
    setForm({
      exam_name: seating.exam_name,
      exam_date: seating.exam_date,
      shift: seating.shift,
      building: seating.building,
      room_no: seating.room_no,
      subject_id: String(seating.subject_id || ''),
      assignments: `${seating.roll_number || seating.single_roll_no || ''}, ${seating.seat_number || ''}`,
    })
    setErrorMessage('')
    setSuccessMessage('')
  }

  const deleteSeating = async (seating) => {
    if (!window.confirm(`Delete the seating for ${seating.roll_number || seating.single_roll_no}?`)) return
    setErrorMessage('')
    setSuccessMessage('')
    setIsSaving(true)
    try {
      await api.delete(`/exam-seatings/${seating.id}`)
      setSuccessMessage('Exam seating deleted.')
      setIsLoading(true)
      await loadData()
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSaving(false)
    }
  }

  const downloadSheet = async (sheet) => {
    if (!sheet.attachment_url) return
    try {
      const { data } = await api.get(sheet.attachment_url, { responseType: 'blob' })
      downloadBlob(data, `exam-sheet-${sheet.id}`)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    }
  }

  return (
    <section className="mx-auto max-w-7xl space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Exam management</h2>
          <p className="mt-1 text-sm text-slate-600">Allocate room seats and review midterm marks and uploaded exam sheets.</p>
        </div>
        <button type="button" onClick={refresh} disabled={isLoading} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">Refresh</button>
      </div>
      {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
      {successMessage && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">{successMessage}</p>}

      <form onSubmit={saveSeating} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <h3 className="font-semibold text-slate-900 sm:col-span-2 lg:col-span-3">{editingId ? 'Edit exam seating' : 'Allocate exam seating'}</h3>
        <label className="text-sm font-medium text-slate-700">Exam name<input required maxLength={200} className={fieldClass} value={form.exam_name} onChange={(event) => setForm((current) => ({ ...current, exam_name: event.target.value }))} /></label>
        <label className="text-sm font-medium text-slate-700">Exam date<input required type="date" className={fieldClass} value={form.exam_date} onChange={(event) => setForm((current) => ({ ...current, exam_date: event.target.value }))} /></label>
        <label className="text-sm font-medium text-slate-700">Subject<select required className={fieldClass} value={form.subject_id} onChange={(event) => setForm((current) => ({ ...current, subject_id: event.target.value }))}><option value="">Select subject</option>{subjects.map((subject) => <option key={subject.id} value={subject.id}>{subject.code} — {subject.name}</option>)}</select></label>
        <label className="text-sm font-medium text-slate-700">Shift / slot<input required maxLength={40} className={fieldClass} value={form.shift} onChange={(event) => setForm((current) => ({ ...current, shift: event.target.value }))} /></label>
        <label className="text-sm font-medium text-slate-700">Building<input required maxLength={120} className={fieldClass} value={form.building} onChange={(event) => setForm((current) => ({ ...current, building: event.target.value }))} /></label>
        <label className="text-sm font-medium text-slate-700">Room / hall<input required maxLength={40} className={fieldClass} value={form.room_no} onChange={(event) => setForm((current) => ({ ...current, room_no: event.target.value }))} /></label>
        <label className="text-sm font-medium text-slate-700 sm:col-span-2 lg:col-span-3">Roll number, seat number (one per line)
          <textarea required rows={3} disabled={Boolean(editingId)} placeholder={'0176CS241001, A01\n0176CS241002, A02'} className={fieldClass} value={form.assignments} onChange={(event) => setForm((current) => ({ ...current, assignments: event.target.value }))} />
        </label>
        <div className="flex gap-2 sm:col-span-2 lg:col-span-3">
          <button type="submit" disabled={isSaving || !subjects.length} className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">{isSaving ? 'Saving…' : editingId ? 'Save seating' : 'Assign seats'}</button>
          {editingId && <button type="button" onClick={resetForm} className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700">Cancel</button>}
        </div>
      </form>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4"><h3 className="font-semibold text-slate-900">Seat allocations</h3></div>
        {isLoading ? <p role="status" className="p-6 text-sm text-slate-500">Loading seat allocations…</p> : seatings.length === 0 ? <p className="p-6 text-sm text-slate-500">No exam seating allocated.</p> : (
          <table className="w-full min-w-[850px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Exam / date</th><th className="px-4 py-3">Student</th><th className="px-4 py-3">Subject / slot</th><th className="px-4 py-3">Room</th><th className="px-4 py-3">Seat</th><th className="px-4 py-3">Actions</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{seatings.map((seating) => <tr key={seating.id}><td className="px-4 py-3">{seating.exam_name}<span className="block text-xs text-slate-500">{seating.exam_date}</span></td><td className="px-4 py-3">{seating.roll_number || seating.single_roll_no}<span className="block text-xs text-slate-500">{seating.student?.name}</span></td><td className="px-4 py-3">{seating.subject?.code || '—'}<span className="block text-xs text-slate-500">{seating.shift}</span></td><td className="px-4 py-3">{seating.building} · {seating.room_no}</td><td className="px-4 py-3 font-semibold">{seating.seat_number || '—'}</td><td className="px-4 py-3"><div className="flex gap-3"><button type="button" onClick={() => editSeating(seating)} className="font-medium text-indigo-600 hover:text-indigo-800">Edit</button><button type="button" disabled={isSaving} onClick={() => deleteSeating(seating)} className="font-medium text-red-600 hover:text-red-800">Delete</button></div></td></tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4"><h3 className="font-semibold text-slate-900">Midterm marks overview</h3></div>
        {marks.length === 0 ? <p className="p-6 text-sm text-slate-500">No midterm marks recorded.</p> : (
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Subject</th><th className="px-4 py-3">Term</th><th className="px-4 py-3">Marks</th><th className="px-4 py-3">Percent / status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{marks.map((mark) => <tr key={mark.id}><td className="px-4 py-3">{mark.student?.roll_number} — {mark.student?.name}</td><td className="px-4 py-3">{mark.subject?.code} — {mark.subject?.name}</td><td className="px-4 py-3">{mark.exam_term}</td><td className="px-4 py-3">{mark.marks_obtained} / {mark.max_marks}</td><td className="px-4 py-3">{mark.percentage}% · {mark.status}</td></tr>)}</tbody>
          </table>
        )}
      </section>

      <section className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-5 py-4"><h3 className="font-semibold text-slate-900">Exam sheets overview</h3></div>
        {sheets.length === 0 ? <p className="p-6 text-sm text-slate-500">No exam sheets uploaded.</p> : (
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Student</th><th className="px-4 py-3">Subject / term</th><th className="px-4 py-3">Date / status</th><th className="px-4 py-3">Attendance</th><th className="px-4 py-3">File</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{sheets.map((sheet) => <tr key={sheet.id}><td className="px-4 py-3">{sheet.student?.roll_number} — {sheet.student?.name}</td><td className="px-4 py-3">{sheet.subject?.code} · {sheet.exam_term}</td><td className="px-4 py-3">{sheet.exam_date} · {sheet.exam_status}</td><td className="px-4 py-3">{sheet.overall_attendance_pct}%</td><td className="px-4 py-3">{sheet.attachment_url ? <button type="button" onClick={() => downloadSheet(sheet)} className="font-medium text-indigo-600 hover:text-indigo-800">Download</button> : '—'}</td></tr>)}</tbody>
          </table>
        )}
      </section>
    </section>
  )
}
