import { lazy } from 'react'
import type { RouteObject } from 'react-router-dom'
import { SiteLayout } from './components/layout/SiteLayout'
import AboutPage from './pages/AboutPage'
import HomePage from './pages/HomePage'
import NotFoundPage from './pages/NotFoundPage'
import PortfolioPage from './pages/PortfolioPage'
import ProcessPage from './pages/ProcessPage'
import ProjectDetailPage from './pages/ProjectDetailPage'
import ServicesPage from './pages/ServicesPage'

// Contact carries the validation library; loaded on demand (prefetched on idle in the browser).
export const loadContact = () => import('./pages/ContactPage')
const ContactPage = lazy(loadContact)

// Admin dashboard — separate lazy chunks, never loaded by public visitors.
const AdminLayout = lazy(() => import('./admin/AdminLayout'))
const AdminLogin = lazy(() => import('./admin/pages/LoginPage'))
const AdminOverview = lazy(() => import('./admin/pages/OverviewPage'))
const AdminEnquiries = lazy(() => import('./admin/pages/EnquiriesPage'))
const AdminEnquiry = lazy(() => import('./admin/pages/EnquiryDetailPage'))
const AdminProjects = lazy(() => import('./admin/pages/ProjectsPage'))
const AdminProjectEdit = lazy(() => import('./admin/pages/ProjectEditPage'))
const AdminServices = lazy(() => import('./admin/pages/ServicesPage'))
const AdminTestimonials = lazy(() => import('./admin/pages/TestimonialsPage'))
const AdminAnalytics = lazy(() => import('./admin/pages/AnalyticsPage'))
const AdminSettings = lazy(() => import('./admin/pages/SettingsPage'))

/** Single route table shared by the browser router and the build-time prerenderer. */
export const routes: RouteObject[] = [
  {
    element: <SiteLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'about', element: <AboutPage /> },
      { path: 'portfolio', element: <PortfolioPage /> },
      { path: 'portfolio/:slug', element: <ProjectDetailPage /> },
      { path: 'services', element: <ServicesPage /> },
      { path: 'process', element: <ProcessPage /> },
      { path: 'contact', element: <ContactPage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
  { path: 'admin/login', element: <AdminLogin /> },
  {
    path: 'admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <AdminOverview /> },
      { path: 'enquiries', element: <AdminEnquiries /> },
      { path: 'enquiries/:id', element: <AdminEnquiry /> },
      { path: 'projects', element: <AdminProjects /> },
      { path: 'projects/new', element: <AdminProjectEdit /> },
      { path: 'projects/:id', element: <AdminProjectEdit /> },
      { path: 'services', element: <AdminServices /> },
      { path: 'testimonials', element: <AdminTestimonials /> },
      { path: 'analytics', element: <AdminAnalytics /> },
      { path: 'settings', element: <AdminSettings /> },
    ],
  },
]
