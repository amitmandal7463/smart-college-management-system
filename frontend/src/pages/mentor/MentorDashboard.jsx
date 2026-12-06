import AppealReview from '../../components/AppealReview'
import CollegeCommunications from '../../components/CollegeCommunications'
import DispatchLogs from '../../components/DispatchLogs'
import NotificationBell from '../../components/NotificationBell'
import AccountSecurity from '../../components/AccountSecurity'
import { useAuth } from '../../context/useAuth'

export default function MentorDashboard() {
  const { logout } = useAuth()

  return (
    <main className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-4 sm:px-8">
          <div>
            <p className="text-sm font-semibold text-indigo-600">Smart College</p>
            <h1 className="text-xl font-bold text-slate-900">Mentor dashboard</h1>
          </div>
          <div className="flex items-center gap-3">
            <NotificationBell />
            <AccountSecurity />
            <button type="button" onClick={logout} className="rounded-lg border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50">Sign out</button>
          </div>
        </div>
      </header>
      <div className="mx-auto max-w-6xl space-y-4 px-5 py-8 sm:px-8">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Absent appeal review</h2>
          <p className="mt-1 text-sm text-slate-600">Review appeals from students in your assigned department and section.</p>
        </div>
        <AppealReview />
        <CollegeCommunications />
        <DispatchLogs />
      </div>
    </main>
  )
}
