import { BrowserRouter, Link, Navigate, Route, Routes } from 'react-router-dom'
import Login from './pages/Login.jsx'
import ActivateAccount from './pages/ActivateAccount.jsx'
import AdminDashboard from './pages/admin/AdminDashboard.jsx'
import FacultyAttendance from './pages/faculty/FacultyAttendance.jsx'
import MentorDashboard from './pages/mentor/MentorDashboard.jsx'
import ParentAttendance from './pages/parent/ParentAttendance.jsx'
import StudentAttendance from './pages/student/StudentAttendance.jsx'
import ProtectedRoute from './components/ProtectedRoute.jsx'
import { useAuth } from './context/useAuth'

const dashboardRoutes = {
  admin: '/admin',
  faculty: '/faculty',
  mentor: '/mentor',
  student: '/student',
  parent: '/parent',
}

function Unauthorized() {
  return (
    <main className="grid min-h-screen place-items-center bg-slate-50 px-6">
      <section className="max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <p className="text-sm font-semibold text-red-600">403 Forbidden</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">Access not permitted</h1>
        <p className="mt-2 text-slate-600">Your account does not have access to this dashboard.</p>
        <Link className="mt-5 inline-block font-medium text-indigo-600 hover:text-indigo-700" to="/">
          Go to your dashboard
        </Link>
      </section>
    </main>
  )
}

function AppRoutes() {
  const { user } = useAuth()
  const home = user ? dashboardRoutes[user.role] || '/login' : '/login'

  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route path="/" element={<Login />} />
      <Route path="/activate" element={<ActivateAccount />} />
      <Route
        path="/admin"
        element={<ProtectedRoute allowedRoles={['admin']}><AdminDashboard /></ProtectedRoute>}
      />
      <Route
        path="/faculty"
        element={<ProtectedRoute allowedRoles={['faculty']}><FacultyAttendance /></ProtectedRoute>}
      />
      <Route
        path="/mentor"
        element={<ProtectedRoute allowedRoles={['mentor']}><MentorDashboard /></ProtectedRoute>}
      />
      <Route
        path="/student"
        element={<ProtectedRoute allowedRoles={['student']}><StudentAttendance /></ProtectedRoute>}
      />
      <Route
        path="/parent"
        element={<ProtectedRoute allowedRoles={['parent']}><ParentAttendance /></ProtectedRoute>}
      />
      <Route path="/unauthorized" element={<Unauthorized />} />
      <Route path="*" element={<Navigate to={home} replace />} />
    </Routes>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
