import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ErrorBoundary from './components/ErrorBoundary'
import ProtectedRoute from './components/ProtectedRoute'
import LoadingSpinner from './components/LoadingSpinner'

const Home = lazy(() => import('./pages/Home'))
const Signup = lazy(() => import('./pages/Signup'))
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'))
const MainLayout = lazy(() => import('./layouts/MainLayout'))
const Dashboard = lazy(() => import('./pages/Dashboard'))
const Assignments = lazy(() => import('./pages/Assignments'))
const Attendance = lazy(() => import('./pages/Attendance'))
const Courses = lazy(() => import('./pages/Courses'))
const Resources = lazy(() => import('./pages/Resources'))
const Calendar = lazy(() => import('./pages/Calendar'))
const Profile = lazy(() => import('./pages/Profile'))
const Settings = lazy(() => import('./pages/Settings'))
const Notifications = lazy(() => import('./pages/Notifications'))
const AIStudio = lazy(() => import('./pages/AIStudio'))
const AIToolView = lazy(() => import('./pages/AIToolView'))

const PageLoader = () => (
  <div className="min-h-[60vh] w-full flex items-center justify-center">
    <LoadingSpinner size="lg" />
  </div>
)

function App() {
  useEffect(() => {
    document.documentElement.classList.remove('dark');
    localStorage.setItem('theme', 'light');
  }, []);

  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              {/* First Page / Landing & Login Routes */}
              <Route path="/" element={<Home />} />
              <Route path="/login" element={<Home />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/forgot-password" element={<ForgotPassword />} />
              
              {/* Student App Portal Routes (All accessible in guest & authenticated mode) */}
              <Route element={<MainLayout />}>
                <Route path="/dashboard" element={<ProtectedRoute allowGuest={true}><Dashboard /></ProtectedRoute>} />
                <Route path="/attendance" element={<ProtectedRoute allowGuest={true}><Attendance /></ProtectedRoute>} />
                <Route path="/assignments" element={<ProtectedRoute allowGuest={true}><Assignments /></ProtectedRoute>} />
                <Route path="/courses" element={<ProtectedRoute allowGuest={true}><Courses /></ProtectedRoute>} />
                <Route path="/resources" element={<ProtectedRoute allowGuest={true}><Resources /></ProtectedRoute>} />
                <Route path="/ai-studio" element={<ProtectedRoute allowGuest={true}><AIStudio /></ProtectedRoute>} />
                <Route path="/ai-studio/tool/:toolId" element={<ProtectedRoute allowGuest={true}><AIToolView /></ProtectedRoute>} />

                <Route path="/calendar" element={<ProtectedRoute allowGuest={true}><Calendar /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute allowGuest={true}><Profile /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute allowGuest={true}><Settings /></ProtectedRoute>} />
                <Route path="/notifications" element={<ProtectedRoute allowGuest={true}><Notifications /></ProtectedRoute>} />

                <Route path="*" element={<Navigate to="/" replace />} />
              </Route>
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  )
}

export default App
