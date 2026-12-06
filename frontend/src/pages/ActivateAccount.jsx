import { useState } from 'react'
import { Eye, EyeOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../api/axios'
import PublicPortalLayout from '../components/PublicPortalLayout'

const collegeName = 'Lakshmi Narain College of Technology Excellence (LNCTE), Bhopal'
const enrollmentPattern = /^[0-9]{4}[A-Z]{2}[0-9]{6}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const passwordRules = [
  { label: 'At least 8 characters', test: (value) => value.length >= 8 },
  { label: 'One uppercase letter', test: (value) => /[A-Z]/.test(value) },
  { label: 'One lowercase letter', test: (value) => /[a-z]/.test(value) },
  { label: 'One number', test: (value) => /\d/.test(value) },
  { label: 'One special character (@$!%*?&#)', test: (value) => /[@$!%*?&#]/.test(value) },
  { label: 'Only supported password characters', test: (value) => /^[A-Za-z\d@$!%*?&#]*$/.test(value) },
]

const fieldClass =
  'mt-1 w-full rounded-lg border border-white/10 bg-[#070B14]/75 px-3.5 py-2.5 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-[#00F5D4]/60 focus:ring-2 focus:ring-[#00F5D4]/10'

function getErrorMessage(error) {
  return error.response?.data?.error || 'Unable to activate the account. Please try again.'
}

export default function ActivateAccount() {
  const [role, setRole] = useState('student')
  const [enrollment, setEnrollment] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const validEnrollment = enrollmentPattern.test(enrollment.trim().toUpperCase())
  const passwordMatches = confirmPassword.length > 0 && password === confirmPassword

  const handleSubmit = async (event) => {
    event.preventDefault()
    setErrorMessage('')
    setSuccessMessage('')
    const normalizedEmail = email.trim().toLowerCase()
    const normalizedEnrollment = enrollment.trim().toUpperCase()
    if (!enrollmentPattern.test(normalizedEnrollment)) {
      setErrorMessage('Enter your enrollment number in the format 0176CS241001.')
      return
    }
    if (!emailPattern.test(normalizedEmail)) {
      setErrorMessage('Enter the valid email address registered by your College Admin.')
      return
    }
    if (!passwordRules.every((rule) => rule.test(password))) {
      setErrorMessage('Choose a password that satisfies every password requirement.')
      return
    }
    if (password !== confirmPassword) {
      setErrorMessage('Password and confirmation do not match.')
      return
    }

    setIsSubmitting(true)
    try {
      const { data } = await api.post('/auth/activate-account', {
        role,
        college_name: collegeName,
        roll_number: normalizedEnrollment,
        email: normalizedEmail,
        password,
        confirm_password: confirmPassword,
      })
      setSuccessMessage(`${data.message} Account: ${data.user.email}`)
      setPassword('')
      setConfirmPassword('')
    } catch (error) {
      setErrorMessage(getErrorMessage(error))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <PublicPortalLayout>
      <main className="mx-auto grid max-w-7xl items-start gap-10 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[0.78fr_1.22fr] lg:items-center lg:gap-16 lg:py-16">
        <section className="lg:sticky lg:top-28">
          <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-[#F59E0B]/20 bg-[#F59E0B]/[0.06] px-3 py-1.5 text-xs font-medium text-[#F6BD58]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]" />
            College-verified access
          </div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#00F5D4]">LNCTE · Session 2026–27</p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight text-white sm:text-5xl">
            Your campus account,
            <span className="block text-slate-400">ready when you are.</span>
          </h1>
          <p className="mt-5 max-w-lg text-sm leading-7 text-slate-400 sm:text-base">
            Activate the account pre-enrolled by your College Admin. Students verify their enrollment; parents verify their linked student.
          </p>

          <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
            <article className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">01 / Enrollment</p>
              <p className="mt-2 text-sm font-medium text-white">Registered email + enrollment number</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">Your information must match the record held by LNCTE.</p>
            </article>
            <article className="rounded-xl border border-white/10 bg-white/[0.03] p-4">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-slate-500">02 / Account security</p>
              <p className="mt-2 text-sm font-medium text-white">Set a strong personal password</p>
              <p className="mt-1 text-xs leading-5 text-slate-500">Use uppercase, lowercase, a number and a special character.</p>
            </article>
          </div>
        </section>

        <section aria-labelledby="activation-title" className="relative mx-auto w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-slate-900/80 p-5 backdrop-blur-xl sm:p-7 lg:p-8">
          <div aria-hidden="true" className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00F5D4] to-transparent" />
          <div className="mb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">First-time portal access</p>
            <h2 id="activation-title" className="mt-2 text-2xl font-semibold tracking-tight text-white">Activate your account</h2>
            <p className="mt-1.5 text-sm text-slate-400">Only accounts already enrolled by your College Admin can continue.</p>
          </div>

          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="grid gap-4 sm:grid-cols-2">
              <label htmlFor="activation-role" className="block text-xs font-medium text-slate-300">
                Account type
                <select id="activation-role" required value={role} onChange={(event) => setRole(event.target.value)} className={fieldClass}>
                  <option className="bg-[#0B1120]" value="student">Student</option>
                  <option className="bg-[#0B1120]" value="parent">Parent</option>
                </select>
              </label>

              <label htmlFor="college-name" className="block text-xs font-medium text-slate-300">
                College
                <input id="college-name" value={collegeName} readOnly className={`${fieldClass} cursor-not-allowed text-slate-400`} />
              </label>
            </div>

            <label htmlFor="enrollment" className="block text-xs font-medium text-slate-300">
              {role === 'student' ? 'Enrollment number' : 'Linked student enrollment number'}
              <input
                id="enrollment"
                name="roll_number"
                type="text"
                autoComplete="off"
                required
                maxLength={12}
                value={enrollment}
                onChange={(event) => setEnrollment(event.target.value.toUpperCase())}
                aria-describedby="enrollment-hint"
                className={fieldClass}
                placeholder="0176CS241001"
              />
              <span id="enrollment-hint" className={`mt-1.5 block text-[11px] ${enrollment && !validEnrollment ? 'text-[#F6BD58]' : 'text-slate-500'}`}>
                4 digits, 2 letters, then 6 digits (for example 0176CS241001).
              </span>
            </label>

            <label htmlFor="registered-email" className="block text-xs font-medium text-slate-300">
              Registered college email
              <input id="registered-email" name="email" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} className={fieldClass} placeholder="name@college.edu" />
            </label>

            <label htmlFor="activation-password" className="block text-xs font-medium text-slate-300">
              New password
              <span className="relative mt-1 block">
                <input
                  id="activation-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className={`${fieldClass} pr-12`}
                  placeholder="Create a strong password"
                />
                <button type="button" aria-label={showPassword ? 'Hide password' : 'Show password'} onClick={() => setShowPassword((visible) => !visible)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 transition hover:text-[#00F5D4]">
                  {showPassword ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                </button>
              </span>
            </label>

            <ul aria-label="Password requirements" className="grid gap-x-4 gap-y-1.5 sm:grid-cols-2">
              {passwordRules.map((rule) => {
                const valid = rule.test(password)
                return (
                  <li key={rule.label} className={`text-[11px] ${valid ? 'text-[#00F5D4]' : 'text-slate-500'}`}>
                    <span aria-hidden="true">{valid ? '✓' : '○'}</span> {rule.label}
                  </li>
                )
              })}
            </ul>

            <label htmlFor="confirm-password" className="block text-xs font-medium text-slate-300">
              Confirm password
              <input id="confirm-password" name="confirm_password" type="password" autoComplete="new-password" required value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} aria-describedby="password-match" className={fieldClass} />
              {confirmPassword && <span id="password-match" role="status" className={`mt-1.5 block text-[11px] ${passwordMatches ? 'text-[#00F5D4]' : 'text-rose-300'}`}>{passwordMatches ? 'Passwords match.' : 'Passwords do not match.'}</span>}
            </label>

            {errorMessage && <p role="alert" className="rounded-lg border border-rose-400/20 bg-rose-400/[0.07] px-3.5 py-2.5 text-sm text-rose-300">{errorMessage}</p>}
            {successMessage && (
              <p role="status" className="rounded-lg border border-[#00F5D4]/20 bg-[#00F5D4]/[0.06] px-3.5 py-2.5 text-sm text-[#B9FFF5]">
                {successMessage} <Link to="/login" className="font-semibold text-[#00F5D4] underline">Sign in</Link>
              </p>
            )}

            <button type="submit" disabled={isSubmitting} className="w-full rounded-lg bg-[#00F5D4] px-4 py-3 text-sm font-semibold text-[#071019] transition hover:bg-[#70ffe9] focus:outline-none focus:ring-4 focus:ring-[#00F5D4]/20 disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? 'Verifying enrollment…' : 'Verify and activate account'}
            </button>
          </form>

          <p className="mt-5 border-t border-white/10 pt-4 text-center text-xs text-slate-500">
            Already activated? <Link to="/login" className="font-medium text-[#00F5D4] transition hover:text-white">Sign in</Link>
          </p>
        </section>
      </main>
    </PublicPortalLayout>
  )
}
