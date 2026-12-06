import { useCallback, useEffect, useState } from 'react'
import api from '../api/axios'

const channels = ['in_app', 'email', 'sms_mock', 'voice_call_mock']
const statuses = ['sent', 'queued', 'failed']

function getErrorMessage(error) {
  return error.response?.data?.error || 'Unable to load alert dispatch logs.'
}

export default function DispatchLogs() {
  const [logs, setLogs] = useState([])
  const [channel, setChannel] = useState('')
  const [status, setStatus] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')

  const loadLogs = useCallback(async () => {
    setErrorMessage('')
    try {
      const { data } = await api.get('/notifications/dispatch-logs', {
        params: {
          ...(channel ? { channel } : {}),
          ...(status ? { status } : {}),
          limit: 100,
        },
      })
      setLogs(data.logs)
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsLoading(false)
    }
  }, [channel, status])

  useEffect(() => {
    let active = true
    api.get('/notifications/dispatch-logs', {
      params: {
        ...(channel ? { channel } : {}),
        ...(status ? { status } : {}),
        limit: 100,
      },
    })
      .then(({ data }) => {
        if (active) setLogs(data.logs)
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
  }, [channel, status])

  return (
    <section className="mx-auto max-w-7xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Alert dispatch logs</h2>
          <p className="mt-1 text-sm text-slate-600">Recent notifications and delivery status.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <label className="text-xs font-medium text-slate-600">Channel
            <select value={channel} onChange={(event) => { setChannel(event.target.value); setIsLoading(true) }} className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-800">
              <option value="">All channels</option>
              {channels.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <label className="text-xs font-medium text-slate-600">Status
            <select value={status} onChange={(event) => { setStatus(event.target.value); setIsLoading(true) }} className="ml-2 rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm text-slate-800">
              <option value="">All statuses</option>
              {statuses.map((value) => <option key={value} value={value}>{value}</option>)}
            </select>
          </label>
          <button type="button" onClick={() => { setIsLoading(true); loadLogs() }} disabled={isLoading} className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 disabled:opacity-50">Refresh</button>
        </div>
      </div>
      {errorMessage && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMessage}</p>}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        {isLoading ? <p role="status" className="p-6 text-center text-sm text-slate-500">Loading dispatch logs…</p> : logs.length === 0 ? <p className="p-6 text-center text-sm text-slate-500">No dispatch logs match these filters.</p> : (
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3">Time</th><th className="px-4 py-3">Event</th><th className="px-4 py-3">Recipient</th><th className="px-4 py-3">Channel</th><th className="px-4 py-3">Status</th></tr></thead>
            <tbody className="divide-y divide-slate-100">{logs.map((log) => <tr key={log.id}><td className="whitespace-nowrap px-4 py-3 text-slate-600">{new Date(log.created_at).toLocaleString()}</td><td className="px-4 py-3"><span className="font-medium text-slate-900">{log.title}</span><span className="block text-xs text-slate-500">{log.type}</span><span className="block max-w-sm truncate text-xs text-slate-500">{log.message}</span></td><td className="px-4 py-3">{log.recipient?.name || 'Unknown'}<span className="block text-xs capitalize text-slate-500">{log.recipient?.role}{log.recipient?.linked_student ? ` · ${log.recipient.linked_student.roll_number}` : ''}</span></td><td className="px-4 py-3">{log.channel}</td><td className="px-4 py-3"><span className={`rounded-full px-2 py-1 text-xs font-semibold ${log.status === 'sent' ? 'bg-emerald-50 text-emerald-700' : log.status === 'failed' ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-700'}`}>{log.status}</span></td></tr>)}</tbody>
          </table>
        )}
      </div>
    </section>
  )
}
