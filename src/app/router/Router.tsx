import { lazy, Suspense, useLayoutEffect } from 'react'
import {
  createBrowserRouter,
  createRoutesFromElements,
  RouterProvider,
  Outlet,
  Navigate,
  Route,
  useLocation,
} from 'react-router-dom'
import { ADMIN_MAIN_SCROLL_AREA_ID, MERCHANT_MAIN_SCROLL_AREA_ID } from '../../constants/layout'
import {
  MerchantOnboardingRoute,
  MerchantProtectedRoute,
  ProtectedRoute,
} from './ProtectedRoute'
import { MerchantLayout } from './MerchantLayout'
import { MerchantControlLayout } from './MerchantControlLayout'
import { MerchantApplicationLayout } from './MerchantApplicationLayout'
import { RouteLoadingFallback } from './RouteLoadingFallback'
import { UnsavedChangesProvider } from '../../components/common/UnsavedChangesProvider'

const LoginPage = lazy(() => import('../../pages/login/LoginPage'))
const CommunityContentPage = lazy(() => import('../../features/admin/community/pages/CommunityContentPage'))
const CommunityReportsPage = lazy(() => import('../../features/admin/community/pages/CommunityReportsPage'))
const DashboardPage = lazy(() => import('../../features/admin/dashboard/pages/DashboardPage'))
const NotFoundPage = lazy(() => import('../../pages/notFound/NotFoundPage'))
const PlaceManagePage = lazy(() => import('../../features/admin/places/pages/PlaceManagePage'))
const PlaceMergePage = lazy(() => import('../../features/admin/placeMerge/pages/PlaceMergePage'))
const PlaceDuplicateCandidatePage = lazy(
  () => import('../../features/admin/placeMerge/pages/PlaceDuplicateCandidatePage'),
)
const PlaceVerificationPage = lazy(
  () => import('../../features/admin/placeVerification/pages/PlaceVerificationPage'),
)
const UserBanPage = lazy(() => import('../../features/admin/userBans/pages/UserBanPage'))
const RecommendationMetricsPage = lazy(
  () => import('../../features/admin/recommendationMetrics/pages/RecommendationMetricsPage'),
)
const MerchantOwnerPage = lazy(() => import('../../features/admin/merchantOwners/pages/MerchantOwnerPage'))
const AdminReservationReviewPage = lazy(
  () => import('../../features/admin/reservations/pages/AdminReservationReviewPage'),
)
const TrustScorePage = lazy(() => import('../../features/admin/trustScore/pages/TrustScorePage'))
const VisitorVerificationPage = lazy(
  () => import('../../features/admin/visitorVerification/pages/VisitorVerificationPage'),
)
const ScoutPage = lazy(() => import('../../features/admin/scout/pages/ScoutPage'))
const VerifiedBoostProductPage = lazy(
  () => import('../../features/admin/verifiedBoostProduct/pages/VerifiedBoostProductPage'),
)
const UserRolePage = lazy(() => import('../../features/admin/userRoles/pages/UserRolePage'))
const MerchantPlaceApplicationReviewPage = lazy(
  () => import('../../features/admin/merchantApplications/pages/MerchantPlaceApplicationReviewPage'),
)
const PlaceReviewDeletionPage = lazy(
  () => import('../../features/admin/placeReviewDeletion/pages/PlaceReviewDeletionPage'),
)
const S3OrphanPage = lazy(() => import('../../features/admin/s3Orphans/pages/S3OrphanPage'))
const NotificationOperationsPage = lazy(
  () => import('../../features/admin/notificationOperations/pages/NotificationOperationsPage'),
)
const OperationHistoryPage = lazy(
  () => import('../../features/admin/operationHistory/pages/OperationHistoryPage'),
)
const MerchantStorePage = lazy(() => import('../../features/merchant/store/pages/MerchantStorePage'))
const MerchantOnboardingPage = lazy(
  () => import('../../features/merchant/onboarding/pages/MerchantOnboardingPage'),
)
const MerchantPlaceApplicationPage = lazy(
  () => import('../../features/merchant/placeApplication/pages/MerchantPlaceApplicationPage'),
)
const MerchantPlaceRegistrationPage = lazy(
  () => import('../../features/merchant/placeRegistration/pages/MerchantPlaceRegistrationPage'),
)
const MerchantCampaignPage = lazy(
  () => import('../../features/merchant/campaign/pages/MerchantCampaignPage'),
)
const MerchantOperatingNoticePage = lazy(
  () => import('../../features/merchant/operatingNotice/pages/MerchantOperatingNoticePage'),
)
const MerchantOfferPage = lazy(
  () => import('../../features/merchant/offer/pages/MerchantOfferPage'),
)
const MerchantMenuPage = lazy(
  () => import('../../features/merchant/menu/pages/MerchantMenuPage'),
)
const MerchantReservationSetupPage = lazy(
  () => import('../../features/merchant/reservationSetup/pages/MerchantReservationSetupPage'),
)
const MerchantReservationOperationsPage = lazy(
  () => import('../../features/merchant/reservationOperations/pages/MerchantReservationOperationsPage'),
)
const MerchantPaymentsPage = lazy(
  () => import('../../features/merchant/payments/pages/MerchantPaymentsPage'),
)
const MerchantPlaceReverificationPage = lazy(
  () => import('../../features/merchant/placeReverification/pages/MerchantPlaceReverificationPage'),
)
const MerchantPlaceOperationsPage = lazy(
  () => import('../../features/merchant/placeOperations/pages/MerchantPlaceOperationsPage'),
)
const MerchantPlaceReviewPage = lazy(
  () => import('../../features/merchant/placeReview/pages/MerchantPlaceReviewPage'),
)
const MerchantVerifiedBoostPage = lazy(
  () => import('../../features/merchant/verifiedBoost/pages/MerchantVerifiedBoostPage'),
)
const PlaceEventPage = lazy(() => import('../../features/admin/placeEvents/pages/PlaceEventPage'))
const DataQualityPage = lazy(() => import('../../features/admin/dataQuality/pages/DataQualityPage'))

if (typeof window !== 'undefined' && 'scrollRestoration' in window.history) {
  window.history.scrollRestoration = 'manual'
}

const scrollPositionByPathname = new Map<string, number>()

function ScrollToTopOnRouteChange() {
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    const mainScrollArea = document.getElementById(ADMIN_MAIN_SCROLL_AREA_ID)
      ?? document.getElementById(MERCHANT_MAIN_SCROLL_AREA_ID)
    const savedScrollTop = scrollPositionByPathname.get(pathname) ?? 0

    if (mainScrollArea) {
      mainScrollArea.scrollTo({ top: savedScrollTop, left: 0, behavior: 'auto' })

      const saveScrollPosition = () => {
        scrollPositionByPathname.set(pathname, mainScrollArea.scrollTop)
      }

      mainScrollArea.addEventListener('scroll', saveScrollPosition, { passive: true })

      return () => {
        saveScrollPosition()
        mainScrollArea.removeEventListener('scroll', saveScrollPosition)
      }
    }

    window.scrollTo({ top: savedScrollTop, left: 0, behavior: 'auto' })

    const saveWindowScrollPosition = () => {
      scrollPositionByPathname.set(pathname, window.scrollY)
    }

    window.addEventListener('scroll', saveWindowScrollPosition, { passive: true })

    return () => {
      saveWindowScrollPosition()
      window.removeEventListener('scroll', saveWindowScrollPosition)
    }
  }, [pathname])

  return null
}

// 관리자 인증과 보호 라우팅 구조를 관리합니다.
function RouteRoot() {
  return (
    <UnsavedChangesProvider>
      <ScrollToTopOnRouteChange />
      <Suspense fallback={<RouteLoadingFallback />}>
        <Outlet />
      </Suspense>
    </UnsavedChangesProvider>
  )
}

const router = createBrowserRouter(createRoutesFromElements(
        <Route element={<RouteRoot />}>
          <Route path="/" element={<Navigate to="/login" replace />} />
          <Route path="/login" element={<LoginPage />} />
          <Route element={<MerchantControlLayout />}>
            <Route element={<MerchantProtectedRoute />}>
              <Route element={<MerchantLayout />}>
                <Route path="/merchant" element={<MerchantStorePage />} />
                <Route path="/merchant/campaigns" element={<MerchantCampaignPage />} />
                <Route path="/merchant/operating-notices" element={<MerchantOperatingNoticePage />} />
                <Route path="/merchant/offers" element={<MerchantOfferPage />} />
                <Route path="/merchant/menus" element={<MerchantMenuPage />} />
                <Route path="/merchant/reservations/products" element={<Navigate to="/merchant/reservations/setup" replace state={{ reservationProductsRemoved: true }} />} />
                <Route path="/merchant/reservations/setup" element={<MerchantReservationSetupPage />} />
                <Route path="/merchant/reservations" element={<MerchantReservationOperationsPage />} />
                <Route path="/merchant/payments" element={<MerchantPaymentsPage />} />
                <Route path="/merchant/place-reverification" element={<MerchantPlaceReverificationPage />} />
                <Route path="/merchant/place-operations" element={<MerchantPlaceOperationsPage />} />
                <Route path="/merchant/reviews" element={<MerchantPlaceReviewPage />} />
                <Route path="/merchant/verified-boost" element={<MerchantVerifiedBoostPage />} />
              </Route>
            </Route>
            <Route element={<MerchantOnboardingRoute />}>
              <Route path="/merchant/onboarding" element={<MerchantOnboardingPage />} />
              <Route element={<MerchantApplicationLayout />}>
                <Route path="/merchant/place-application" element={<MerchantPlaceApplicationPage />} />
                <Route path="/merchant/place-registration" element={<MerchantPlaceRegistrationPage />} />
                <Route path="/merchant/place-claims" element={<Navigate to="/merchant/place-application" replace />} />
              </Route>
            </Route>
          </Route>
          <Route element={<ProtectedRoute />}>
            <Route path="/community" element={<CommunityContentPage />} />
            <Route path="/community-reports" element={<CommunityReportsPage />} />
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/places" element={<PlaceManagePage />} />
            <Route path="/places/events" element={<PlaceEventPage />} />
            <Route path="/places/duplicates" element={<PlaceMergePage />} />
            <Route
              path="/places/duplicate-candidates"
              element={<PlaceDuplicateCandidatePage />}
            />
            <Route
              path="/places/information-verification"
              element={<PlaceVerificationPage />}
            />
            <Route path="/bans" element={<UserBanPage />} />
            <Route path="/reports/reported-users" element={<Navigate to="/dashboard" replace />} />
            <Route path="/reports/appeals" element={<Navigate to="/dashboard" replace />} />
            <Route
              path="/recommendations/metrics"
              element={<RecommendationMetricsPage />}
            />
            <Route path="/merchant-owners" element={<MerchantOwnerPage />} />
            <Route path="/reservations/review" element={<AdminReservationReviewPage />} />
            <Route
              path="/merchant-place-applications"
              element={<MerchantPlaceApplicationReviewPage />}
            />
            <Route path="/review-deletion-requests" element={<PlaceReviewDeletionPage />} />
            <Route
              path="/place-registration-applications"
              element={<Navigate to="/merchant-place-applications" replace />}
            />
            <Route path="/trust-score" element={<TrustScorePage />} />
            <Route
              path="/merchant-verifications"
              element={<Navigate to="/merchant-place-applications" replace />}
            />
            <Route
              path="/visitor-verifications"
              element={<VisitorVerificationPage />}
            />
            <Route path="/scouts" element={<ScoutPage />} />
            <Route
              path="/verified-boost-products"
              element={<VerifiedBoostProductPage />}
            />
            <Route path="/users/roles" element={<UserRolePage />} />
            <Route
              path="/merchant-place-claims"
              element={<Navigate to="/merchant-place-applications" replace />}
            />
            <Route path="/s3-orphans" element={<S3OrphanPage />} />
            <Route
              path="/operations/notifications"
              element={<NotificationOperationsPage />}
            />
            <Route path="/operations/history" element={<OperationHistoryPage />} />
            <Route path="/data-quality" element={<DataQualityPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Route>
), { basename: import.meta.env.BASE_URL })

export function Router() {
  return <RouterProvider router={router} />
}
