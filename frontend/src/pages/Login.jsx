import { useEffect, useState } from 'react'
import { ArrowRight, Eye, EyeOff, KeyRound, ScanLine, ShieldCheck, UsersRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import PublicPortalLayout from '../components/PublicPortalLayout'
import { useAuth } from '../context/useAuth'

const enrollmentPattern = /^[0-9]{4}[A-Z]{2}[0-9]{6}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const dashboardByRole = {
  admin: '/admin',
  faculty: '/faculty',
  mentor: '/mentor',
  student: '/student',
  parent: '/parent',
}

const demoAccounts = [
  { label: 'Admin', identifier: 'admin@smartcollege.test' },
  { label: 'Faculty', identifier: 'faculty.cse@smartcollege.test' },
  { label: 'Mentor', identifier: 'mentor.cse@smartcollege.test' },
  { label: 'Student', identifier: '0176CS241001', email: 'student1@smartcollege.test' },
  { label: 'Parent', identifier: 'parent1@smartcollege.test' },
]

export default function Login() {
  const { authError, login, user, isLoading } = useAuth()
  const navigate = useNavigate()
  const [identifier, setIdentifier] = useState('')
  const [studentEmail, setStudentEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    if (!isLoading && user) {
      navigate(dashboardByRole[user.role] || '/login', { replace: true })
    }
  }, [isLoading, navigate, user])

  const selectDemoAccount = (account) => {
    setIdentifier(account.identifier)
    setStudentEmail(account.email || '')
    setPassword('')
    setErrorMessage('')
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    const value = identifier.trim()
    const isEnrollmentLogin = enrollmentPattern.test(value.toUpperCase())
    if (!value) {
      setErrorMessage('Enter your college email or enrollment number.')
      return
    }
    if (isEnrollmentLogin) {
      if (!emailPattern.test(studentEmail.trim())) {
        setErrorMessage('Enter a valid email address to update your student account.')
        return
      }
    } else if (!emailPattern.test(value)) {
      setErrorMessage('Enter a valid college email or enrollment number (for example 0176CS241001).')
      return
    }
    if (!password) {
      setErrorMessage('Enter your password.')
      return
    }
    setIsSubmitting(true)

    const credentials = {
      ...(isEnrollmentLogin
        ? { enrollment_number: value.toUpperCase(), email: studentEmail.trim().toLowerCase() }
        : { email: value.toLowerCase() }),
      password,
    }

    try {
      const signedInUser = await login(credentials)
      navigate(dashboardByRole[signedInUser.role] || '/login', { replace: true })
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Unable to sign in. Please try again.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <PublicPortalLayout>
      <main>
        <section className="mx-auto grid min-h-[calc(100svh-8rem)] max-w-7xl items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16 lg:py-16">
          <div className="max-w-3xl">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.035] px-3 py-1.5 text-xs font-medium text-slate-300">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#00F5D4]/60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-[#00F5D4]" />
              </span>
              Session 2026–27 <span className="text-slate-600">•</span> Role-Based Academic ERP
            </div>

            <p className="mb-4 text-sm font-medium tracking-wide text-[#00F5D4]">A clearer view of campus life</p>
            <h1 className="max-w-3xl text-5xl font-semibold leading-[1.06] tracking-tight text-white sm:text-6xl lg:text-7xl">
              One campus.
              <span className="block text-slate-400">Every role, in sync.</span>
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-400 sm:text-lg">
              Notices, attendance, academic progress and exam-day details—connected in one secure campus workspace.
            </p>

            <div className="mt-10 grid max-w-3xl grid-cols-1 divide-y divide-white/10 border-y border-white/10 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="flex items-center gap-3 py-4 sm:pr-4">
                <UsersRound size={17} className="shrink-0 text-[#00F5D4]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-white">5 unified portals</p>
                  <p className="mt-0.5 text-xs text-slate-500">One campus, every role</p>
                </div>
              </div>
              <div className="flex items-center gap-3 py-4 sm:px-4">
                <ScanLine size={17} className="shrink-0 text-[#F59E0B]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-white">Real-time sync</p>
                  <p className="mt-0.5 text-xs text-slate-500">Appeals and exam seats</p>
                </div>
              </div>
              <div className="flex items-center gap-3 py-4 sm:pl-4">
                <ShieldCheck size={17} className="shrink-0 text-[#00F5D4]" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold text-white">RBAC by design</p>
                  <p className="mt-0.5 text-xs text-slate-500">Private, role-scoped access</p>
                </div>
              </div>
            </div>
          </div>

          <section aria-labelledby="login-title" className="relative mx-auto w-full max-w-md overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-6 backdrop-blur-xl sm:p-8">
            <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00F5D4] to-transparent" />
            <div className="mb-7">
              <div className="mb-5 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#00F5D4]/20 bg-[#00F5D4]/[0.07] text-[#00F5D4]">
                <KeyRound size={18} aria-hidden="true" />
              </div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">LNCTE · Secure access</p>
              <h2 id="login-title" className="mt-2 text-2xl font-semibold tracking-tight text-white">Welcome back</h2>
              <p className="mt-1.5 text-sm text-slate-400">Sign in with your college email or enrollment ID.</p>
            </div>

            <form className="space-y-4" onSubmit={handleSubmit}>
              <div>
                <label htmlFor="identifier" className="mb-1.5 block text-xs font-medium text-slate-300">
                  {enrollmentPattern.test(identifier.trim().toUpperCase()) ? 'Enrollment Number' : 'Email or enrollment ID'}
                </label>
                <input
                  id="identifier"
                  name="identifier"
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(event) => { setIdentifier(event.target.value); setErrorMessage('') }}
                  className="w-full rounded-lg border border-white/10 bg-[#070B14]/75 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#00F5D4]/60 focus:ring-2 focus:ring-[#00F5D4]/10"
                  placeholder="name@college.edu or 0176CS241001"
                />
              </div>

              {enrollmentPattern.test(identifier.trim().toUpperCase()) && (
                <div>
                  <label htmlFor="student-email" className="mb-1.5 block text-xs font-medium text-slate-300">Email address</label>
                  <input
                    id="student-email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={studentEmail}
                    onChange={(event) => { setStudentEmail(event.target.value); setErrorMessage('') }}
                    className="w-full rounded-lg border border-white/10 bg-[#070B14]/75 px-3.5 py-3 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#00F5D4]/60 focus:ring-2 focus:ring-[#00F5D4]/10"
                    placeholder="you@example.com"
                  />
                </div>
              )}

              <div>
                <label htmlFor="password" className="mb-1.5 block text-xs font-medium text-slate-300">Password</label>
                <span className="relative block">
                  <input
                    id="password"
                    name="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(event) => { setPassword(event.target.value); setErrorMessage('') }}
                    className="w-full rounded-lg border border-white/10 bg-[#070B14]/75 px-3.5 py-3 pr-12 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#00F5D4]/60 focus:ring-2 focus:ring-[#00F5D4]/10"
                    placeholder="Enter your password"
                  />
                  <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 transition hover:text-[#00F5D4]">
                    {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                  </button>
                </span>
                {enrollmentPattern.test(identifier.trim().toUpperCase()) && (
                  <p className="mt-2 text-xs leading-5 text-slate-500">
                    Use your enrollment number as your password. Your email will be updated after a successful sign-in.
                  </p>
                )}
              </div>

              {(errorMessage || authError) && (
                <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/[0.07] px-3.5 py-2.5 text-sm text-rose-300">
                  {errorMessage || authError}
                </p>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#00F5D4] px-4 py-3 text-sm font-semibold text-[#071019] transition hover:bg-[#70ffe9] focus:outline-none focus:ring-4 focus:ring-[#00F5D4]/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isSubmitting ? 'Signing in…' : 'Sign in to your portal'}
                {!isSubmitting && <ArrowRight size={16} aria-hidden="true" />}
              </button>
            </form>

            {import.meta.env.DEV && (
              <div className="mt-6 border-t border-white/10 pt-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-slate-400">Quick demo access</p>
                  <span className="text-[11px] text-slate-600">Seeded accounts</span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {demoAccounts.map((account) => (
                    <button
                      key={account.label}
                      type="button"
                      onClick={() => selectDemoAccount(account)}
                      className="rounded-md border border-white/10 bg-white/[0.025] px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-[#00F5D4]/40 hover:bg-[#00F5D4]/[0.06] hover:text-[#00F5D4]"
                    >
                      {account.label}
                    </button>
                  ))}
                </div>
                <p className="mt-3 text-[11px] leading-5 text-slate-500">
                  Local seeded accounts use the password configured as <code className="rounded bg-white/[0.06] px-1.5 py-0.5 font-mono text-slate-300">DEMO_PASSWORD</code>.
                  {' '}Imported student accounts use their enrollment number.
                </p>
              </div>
            )}

            <p className="mt-5 text-center text-xs text-slate-500">
              First-time Student / Parent?{' '}
              <Link to="/activate" className="font-medium text-[#00F5D4] transition hover:text-white">
                Activate College Account
              </Link>
            </p>
          </section>
        </section>

        <section id="capabilities" className="mx-auto max-w-7xl scroll-mt-24 px-5 pb-16 sm:px-8 lg:pb-20">
          <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#F59E0B]">Built for campus operations</p>
              <h2 className="mt-2 text-2xl font-semibold tracking-tight text-white sm:text-3xl">Everything connected. Nothing buried.</h2>
            </div>
            <p className="max-w-md text-sm leading-6 text-slate-500">Purpose-built workflows give each member the right information, at the right time.</p>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <article id="portals" className="group relative scroll-mt-24 overflow-hidden rounded-2xl border border-white/10 bg-white/[0.035] p-6 md:col-span-2 md:p-8">
              <div aria-hidden="true" className="absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#00F5D4]/[0.045] blur-3xl" />
              <div className="relative">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-medium text-slate-500">01 / ACCESS</p>
                    <h3 className="mt-3 text-xl font-semibold tracking-tight text-white">5 role-scoped portals</h3>
                  </div>
                  <UsersRound size={20} className="text-[#00F5D4]" aria-hidden="true" />
                </div>
                <p className="mt-2 max-w-lg text-sm leading-6 text-slate-400">A single campus system with clear, secure spaces for the people who make it work.</p>
                <div className="mt-6 flex flex-wrap gap-2">
                  {['Admin', 'Faculty', 'Mentor', 'Student', 'Parent'].map((role, index) => (
                    <span key={role} className={`rounded-full border px-3 py-1.5 text-xs font-medium ${index === 0 || index === 4 ? 'border-[#F59E0B]/20 bg-[#F59E0B]/[0.06] text-[#F6BD58]' : 'border-white/10 bg-white/[0.025] text-slate-300'}`}>
                      {role}
                    </span>
                  ))}
                </div>
              </div>
            </article>

            <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
              <p className="text-xs font-medium text-slate-500">02 / ATTENDANCE</p>
              <ScanLine size={19} className="mt-5 text-[#00F5D4]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-white">Attendance & proof appeals</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">Transparent attendance records with a direct route to faculty review.</p>
            </article>

            <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-6">
              <p className="text-xs font-medium text-slate-500">03 / EXAM READINESS</p>
              <ShieldCheck size={19} className="mt-5 text-[#F59E0B]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-white">Marks & conflict-free seating</h3>
              <p className="mt-2 text-sm leading-6 text-slate-400">Academic updates and exam room details, without seat conflicts.</p>
            </article>

            <article className="rounded-2xl border border-white/10 bg-white/[0.025] p-6 md:col-span-2">
              <p className="text-xs font-medium text-slate-500">04 / CAMPUS COMMS</p>
              <KeyRound size={19} className="mt-5 text-[#00F5D4]" aria-hidden="true" />
              <h3 className="mt-4 text-base font-semibold text-white">Compulsory work & parent alert logs</h3>
              <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Keep acknowledgments, important reminders and family updates visible and accountable.</p>
            </article>
          </div>
        </section>
      </main>
    </PublicPortalLayout>
  )
}
