import { useEffect, useRef, useState } from 'react'
import { Eye, EyeOff, KeyRound, Upload, X } from 'lucide-react'
import api from '../api/axios'
import { useAuth } from '../context/useAuth'

const passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/
const inputClass =
  'mt-1 w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-4 focus:ring-indigo-100'
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])

function getErrorMessage(error, fallback) {
  return error.response?.data?.error || fallback
}

function getInitials(name) {
  return name?.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase() || 'U'
}

export default function AccountSecurity() {
  const { user, updateUser } = useAuth()
  const fileInputRef = useRef(null)
  const [loadedAvatar, setLoadedAvatar] = useState(null)
  const [avatarError, setAvatarError] = useState(null)
  const [avatarRevision, setAvatarRevision] = useState(0)
  const [isOpen, setIsOpen] = useState(false)
  const [selectedPhoto, setSelectedPhoto] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const [photoNotice, setPhotoNotice] = useState('')
  const [isUploading, setIsUploading] = useState(false)
  const [showPasswords, setShowPasswords] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordNotice, setPasswordNotice] = useState('')
  const [isSavingPassword, setIsSavingPassword] = useState(false)

  useEffect(() => {
    let active = true
    let objectUrl = ''

    if (!user?.avatar_url) {
      return () => {
        active = false
      }
    }

    api.get(`/auth/avatar/${user.id}`, { responseType: 'blob' })
      .then(({ data }) => {
        if (active) {
          objectUrl = URL.createObjectURL(data)
          setLoadedAvatar({ userId: user.id, url: user.avatar_url, src: objectUrl })
          setAvatarError(null)
        }
      })
      .catch((error) => {
        if (active) {
          setAvatarError({
            userId: user.id,
            url: user.avatar_url,
            message: getErrorMessage(error, 'Unable to load your profile photo.'),
          })
        }
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [avatarRevision, user?.avatar_url, user?.id])

  const currentAvatar =
    loadedAvatar?.userId === user?.id && loadedAvatar?.url === user?.avatar_url
      ? loadedAvatar
      : null
  const avatarErrorMessage =
    avatarError?.userId === user?.id && avatarError?.url === user?.avatar_url
      ? avatarError.message
      : ''
  const avatarSrc = avatarErrorMessage ? '' : currentAvatar?.src || ''

  const openSettings = () => {
    setIsOpen(true)
    setSelectedPhoto(null)
    setPhotoError('')
    setPhotoNotice('')
    setPasswordError('')
    setPasswordNotice('')
  }

  const close = () => {
    setIsOpen(false)
    setSelectedPhoto(null)
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setPhotoError('')
    setPhotoNotice('')
    setPasswordError('')
    setPasswordNotice('')
    setShowPasswords(false)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const selectPhoto = (event) => {
    const file = event.target.files?.[0] || null
    setSelectedPhoto(null)
    setPhotoError('')
    setPhotoNotice('')
    if (!file) return
    if (!allowedImageTypes.has(file.type)) {
      setPhotoError('Choose a JPG, PNG, or WebP image.')
      event.target.value = ''
      return
    }
    if (file.size > 2 * 1024 * 1024) {
      setPhotoError('Profile photo must be no larger than 2 MB.')
      event.target.value = ''
      return
    }
    setSelectedPhoto(file)
  }

  const uploadPhoto = async (event) => {
    event.preventDefault()
    if (!selectedPhoto) {
      setPhotoError('Choose a profile photo before uploading.')
      return
    }

    const formData = new FormData()
    formData.append('avatar', selectedPhoto)
    setIsUploading(true)
    setPhotoError('')
    setPhotoNotice('')
    try {
      const { data } = await api.post('/auth/avatar', formData)
      if (user?.avatar_url) {
        setLoadedAvatar(null)
        setAvatarRevision((revision) => revision + 1)
      }
      setAvatarError(null)
      updateUser(data.user)
      setSelectedPhoto(null)
      if (fileInputRef.current) fileInputRef.current.value = ''
      setPhotoNotice(data.message)
    } catch (error) {
      setPhotoError(getErrorMessage(error, 'Unable to update your profile photo.'))
    } finally {
      setIsUploading(false)
    }
  }

  const changePassword = async (event) => {
    event.preventDefault()
    setPasswordError('')
    setPasswordNotice('')
    if (!passwordPattern.test(newPassword)) {
      setPasswordError('New password must include uppercase, lowercase, a number, a supported special character, and at least 8 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.')
      return
    }
    if (newPassword === currentPassword) {
      setPasswordError('New password must be different from your current password.')
      return
    }

    setIsSavingPassword(true)
    try {
      const { data } = await api.patch('/auth/change-password', {
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      })
      setPasswordNotice(data.message)
      setCurrentPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error) {
      setPasswordError(getErrorMessage(error, 'Unable to change password. Please try again.'))
    } finally {
      setIsSavingPassword(false)
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label="Open profile and security settings"
        title={`${user?.name || 'Profile'} · ${user?.email || 'Account settings'}`}
        onClick={openSettings}
        className="inline-flex items-center gap-2 rounded-full border border-slate-300 bg-white p-1.5 pr-3 text-sm font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-slate-50"
      >
        <span className="grid h-8 w-8 place-items-center overflow-hidden rounded-full bg-indigo-100 text-xs font-bold text-indigo-700">
          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt=""
              className="h-full w-full object-cover"
              onError={() => setLoadedAvatar((current) => (
                current?.userId === user?.id && current?.url === user?.avatar_url
                  ? null
                  : current
              ))}
            />
          ) : getInitials(user?.name)}
        </span>
        <span className="hidden min-w-0 max-w-32 text-left min-[480px]:block sm:max-w-48">
          <span className="hidden truncate leading-4 sm:block">{user?.name || 'Profile'}</span>
          <span className="block truncate text-[11px] leading-4 text-slate-500">{user?.email}</span>
        </span>
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-slate-950/60 p-4"
          role="presentation"
          onMouseDown={(event) => { if (event.target === event.currentTarget) close() }}
        >
          <section role="dialog" aria-modal="true" aria-labelledby="profile-settings-title" className="my-6 w-full max-w-xl rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7">
            <div className="mb-6 flex items-start justify-between gap-4">
              <div>
                <h2 id="profile-settings-title" className="text-xl font-semibold text-slate-900">Profile & security</h2>
                <p className="mt-1 text-sm text-slate-500">Manage your profile photo and account password.</p>
              </div>
              <button type="button" aria-label="Close profile settings" onClick={close} className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100"><X size={18} /></button>
            </div>

            <section aria-labelledby="profile-photo-heading" className="rounded-xl border border-slate-200 bg-slate-50 p-4 sm:p-5">
              <div className="flex items-center gap-4">
                <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full border border-slate-200 bg-indigo-100 text-lg font-bold text-indigo-700">
                  {avatarSrc ? (
                    <img
                      src={avatarSrc}
                      alt={`${user?.name || 'User'} profile`}
                      className="h-full w-full object-cover"
                      onError={() => setLoadedAvatar((current) => (
                        current?.userId === user?.id && current?.url === user?.avatar_url
                          ? null
                          : current
                      ))}
                    />
                  ) : getInitials(user?.name)}
                </span>
                <div className="min-w-0">
                  <h3 id="profile-photo-heading" className="font-semibold text-slate-900">{user?.name}</h3>
                  <p className="truncate text-sm text-slate-500">{user?.email}</p>
                  <p className="mt-0.5 text-xs capitalize text-slate-500">{user?.role}</p>
                </div>
              </div>
              {avatarErrorMessage && <p role="status" className="mt-3 text-xs text-amber-700">{avatarErrorMessage} Showing initials instead.</p>}

              <form onSubmit={uploadPhoto} className="mt-4">
                <label htmlFor="profile-photo-file" className="mb-1.5 block text-sm font-medium text-slate-700">Profile photo <span className="font-normal text-slate-500">(JPG, PNG, WebP · max 2 MB)</span></label>
                <input
                  ref={fileInputRef}
                  id="profile-photo-file"
                  name="avatar"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                  onChange={selectPhoto}
                  className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-2 file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
                />
                {selectedPhoto && <p className="mt-2 text-xs text-slate-500">Selected: {selectedPhoto.name}</p>}
                {photoError && <p role="alert" className="mt-2 text-sm text-red-700">{photoError}</p>}
                {photoNotice && <p role="status" className="mt-2 text-sm text-emerald-700">{photoNotice}</p>}
                <button type="submit" disabled={isUploading || !selectedPhoto} className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50">
                  <Upload size={15} aria-hidden="true" />
                  {isUploading ? 'Uploading…' : 'Upload / change photo'}
                </button>
              </form>
            </section>

            <section aria-labelledby="change-password-heading" className="mt-6">
              <div className="mb-3 flex items-center gap-2">
                <KeyRound size={16} className="text-indigo-600" aria-hidden="true" />
                <h3 id="change-password-heading" className="font-semibold text-slate-900">Change password</h3>
              </div>
              <form onSubmit={changePassword} className="space-y-3">
                <label className="block text-sm font-medium text-slate-700">
                  Current password
                  <input required autoComplete="current-password" type={showPasswords ? 'text' : 'password'} value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} className={inputClass} />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  New password
                  <span className="relative mt-1 block">
                    <input required autoComplete="new-password" type={showPasswords ? 'text' : 'password'} value={newPassword} onChange={(event) => setNewPassword(event.target.value)} className={`${inputClass} pr-12`} />
                    <button type="button" aria-label={showPasswords ? 'Hide passwords' : 'Show passwords'} onClick={() => setShowPasswords((visible) => !visible)} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-slate-500 hover:text-indigo-700">
                      {showPasswords ? <EyeOff size={17} aria-hidden="true" /> : <Eye size={17} aria-hidden="true" />}
                    </button>
                  </span>
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Confirm new password
                  <input required autoComplete="new-password" type={showPasswords ? 'text' : 'password'} value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} className={inputClass} />
                </label>
                {passwordError && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{passwordError}</p>}
                {passwordNotice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{passwordNotice}</p>}
                <button type="submit" disabled={isSavingPassword} className="w-full rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60">
                  {isSavingPassword ? 'Updating…' : 'Update password'}
                </button>
              </form>
            </section>
          </section>
        </div>
      )}
    </>
  )
}
