import { useEffect, useState } from 'react'
import api from '../api/axios'

export default function AppealScreenshot({ appealId }) {
  const [imageUrl, setImageUrl] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl)
    }
  }, [imageUrl])

  const openScreenshot = async () => {
    setErrorMessage('')
    if (imageUrl) {
      setIsOpen(true)
      return
    }

    setIsLoading(true)
    try {
      const { data } = await api.get(`/appeals/${appealId}/screenshot`, {
        responseType: 'blob',
      })
      setImageUrl(URL.createObjectURL(data))
      setIsOpen(true)
    } catch (error) {
      setErrorMessage(error.response?.data?.error || 'Unable to load screenshot')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openScreenshot}
        disabled={isLoading}
        className="text-sm font-medium text-indigo-600 underline-offset-2 hover:underline disabled:opacity-50"
      >
        {isLoading ? 'Loading proof…' : 'View screenshot'}
      </button>
      {errorMessage && <p role="alert" className="mt-1 text-xs text-red-600">{errorMessage}</p>}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-slate-950/70 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Appeal screenshot"
          onClick={() => setIsOpen(false)}
        >
          <div className="max-h-[90vh] max-w-4xl rounded-xl bg-white p-3 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="mb-2 flex justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100"
              >
                Close
              </button>
            </div>
            <img className="max-h-[78vh] max-w-full object-contain" src={imageUrl} alt="Uploaded absence proof" />
          </div>
        </div>
      )}
    </>
  )
}
