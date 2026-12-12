import { useState, useEffect, useCallback, lazy, Suspense } from "react"
import Navbar from "./components/Navbar"
import HeroBanner from "./components/HeroBanner"
import GrowthLoader from "./components/GrowthLoader"
import ErrorBoundary from "./components/ErrorBoundary"
import { PageSkeleton } from "./components/Skeleton"

// ── Pages (Lazy Chunked) ──
const Home                   = lazy(() => import("./pages/Home"))
const Educaveda              = lazy(() => import("./pages/Educaveda"))
const Store                  = lazy(() => import("./pages/Store"))
const Services               = lazy(() => import("./pages/Services"))
const Cart                   = lazy(() => import("./pages/Cart"))
const Checkout               = lazy(() => import("./pages/Checkout"))
const Orders                 = lazy(() => import("./pages/Orders"))
const Login                  = lazy(() => import("./pages/Login"))
const Admin                  = lazy(() => import("./pages/Admin"))
const AdminProductList       = lazy(() => import("./pages/AdminProductList"))
const AdminUsers             = lazy(() => import("./pages/AdminUsers"))
const PasswordHelp           = lazy(() => import("./pages/PasswordHelp"))
const AdminPasswordReset     = lazy(() => import("./pages/AdminPasswordReset"))
const AdminAddProduct        = lazy(() => import("./pages/AdminAddProduct"))
const AdminRequests          = lazy(() => import("./pages/AdminRequests"))
const AdminEmailSettings     = lazy(() => import("./pages/AdminEmailSettings"))
const RaiseRequest           = lazy(() => import("./pages/RaiseRequest"))
const JoinRequest            = lazy(() => import("./pages/JoinRequest"))
const AdminRequestsHistory   = lazy(() => import("./pages/AdminRequestsHistory"))
const MyCreatedUsers         = lazy(() => import("./pages/MyCreatedUsers"))

// ── Dashboards ──
const DistributorDashboard   = lazy(() => import("./dashboards/DistributorDashboard"))
const SellerDashboard        = lazy(() => import("./dashboards/SellerDashboard"))

// ── Distributor ──
const CreateSeller           = lazy(() => import("./pages/CreateSeller"))

// ── Admin Extra ──
const AdminNetworkView       = lazy(() => import("./pages/AdminNetworkView"))

// ── Coin / Commission / Network ──
const CoinWallet             = lazy(() => import("./pages/CoinWallet"))
const MyCommission           = lazy(() => import("./pages/MyCommission"))
const MyNetwork              = lazy(() => import("./pages/MyNetwork"))

// ── PPC System ──
const PPCWallet              = lazy(() => import("./pages/PPCWallet"))
const WithdrawalRequest      = lazy(() => import("./pages/WithdrawalRequest"))
const AdminPPCSettings       = lazy(() => import("./pages/AdminPPCSettings"))
const AdminWithdrawalManagement = lazy(() => import("./pages/AdminWithdrawalManagement"))
const PPCStatement           = lazy(() => import("./pages/PPCStatement"))
const AdminRoyaltyManagement = lazy(() => import("./pages/AdminRoyaltyManagement"))
const DistributorRoyalty     = lazy(() => import("./pages/DistributorRoyalty"))
const TeamActivityRadar      = lazy(() => import("./pages/TeamActivityRadar"))
const VendorPanel            = lazy(() => import("./pages/VendorPanel"))

// ── Profile ──
const MyProfile              = lazy(() => import("./pages/MyProfile"))

// ── Order Pages ──
const AdminOrders            = lazy(() => import("./pages/AdminOrders"))
const DistributorOrders      = lazy(() => import("./pages/DistributorOrders"))
const SellerOrders           = lazy(() => import("./pages/SellerOrders"))

// ── ☢️ NEW: Data Purge ──
const AdminNukeData          = lazy(() => import("./pages/AdminNukeData"))
const AdminInvoiceSettings   = lazy(() => import("./pages/AdminInvoiceSettings"))
const AdminServices          = lazy(() => import("./pages/AdminServices"))
const AdminBannerManagement  = lazy(() => import("./pages/AdminBannerManagement"))
const DigitalMarketingRouter = lazy(() => import("./pages/DigitalMarketingRouter"))

// ── Contexts ──
import { StoreProvider, useStore } from "./context/StoreContext"
import { AuthProvider, useAuth }   from "./context/AuthContext"
import { NotificationProvider, useNotifications } from "./context/NotificationContext"
import { ThemeProvider } from "./context/ThemeContext"
import { useSEO } from "./utils/useSEO"
import { captureReferralFromUrl } from "./utils/referral"

/* ─── Unauthorized helper ─── */
const Unauth = () => (
  <div style={{ background:"#fff", padding:24, borderRadius:12, color:"#dc2626", fontWeight:700 }}>
    🚫 Unauthorized Access — Admin Only
  </div>
)

function AppContent() {
  const [page, setPage] = useState(() => {
    try {
      const pathname = window.location.pathname.toLowerCase().replace(/^\/+|\/+$/g, '')
      if (pathname === "educaveda" || pathname === "educaveda.html") return "educaveda"
      const params = new URLSearchParams(window.location.search)
      const activeRef = captureReferralFromUrl()
      const explicitPage = params.get("page")
      if (explicitPage === "signup" || params.get("mode") === "signup") return "signup"
      const storeRef = params.get("storeRef") || (explicitPage === "store" ? params.get("ref") : null)
      if (storeRef) {
        return "store"
      }
      if (explicitPage) return explicitPage
      if (params.get("ref") && activeRef) return "join"
      if (params.get("search") || params.get("category")) return "store"
      const saved = sessionStorage.getItem("active_page") || localStorage.getItem("last_active_page")
      if (saved && !["login", "home"].includes(saved)) {
        return saved
      }
    } catch {}
    return "home"
  })

  // Dynamic SEO meta and title management
  useSEO(page)

  // Persist active page for mobile app suspension / tab close / phone call recovery
  useEffect(() => {
    try {
      if (page) {
        sessionStorage.setItem("active_page", page)
        localStorage.setItem("last_active_page", page)
      }
    } catch {}
  }, [page])

  useEffect(() => {
    const handlePageHide = () => {
      try {
        if (page) {
          sessionStorage.setItem("active_page", page)
          localStorage.setItem("last_active_page", page)
        }
      } catch {}
    }
    window.addEventListener("pagehide", handlePageHide)
    window.addEventListener("beforeunload", handlePageHide)
    return () => {
      window.removeEventListener("pagehide", handlePageHide)
      window.removeEventListener("beforeunload", handlePageHide)
    }
  }, [page])

  // Wake backend silently in background so first paint renders at once instead of blocking UI
  const [booting, setBooting] = useState(false)
  const [bootMsg, setBootMsg] = useState("")
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem("sidebar_collapsed") === "true"
    } catch {
      return false
    }
  })

  const toggleCollapse = useCallback(() => {
    setSidebarCollapsed(prev => {
      const next = !prev
      try {
        localStorage.setItem("sidebar_collapsed", String(next))
      } catch {}
      return next
    })
  }, [])

  const { cart = [] }          = useStore() || {}
  const { loggedIn, user, logout, loading } = useAuth() || {}
  const { registerSetPage, pageBadge = {} } = useNotifications()
  const safeUser = user || {}
  const role     = safeUser?.role || "guest"

  /* ✅ Register setPage so notifications can redirect */
  useEffect(() => {
    registerSetPage(setPage)
  }, [registerSetPage])

  /* 🔗 Check if visitor arrived via referral link (e.g. ?ref=DB001) */
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (params.get("ref") && !params.get("page") && !params.get("mode")) {
      setPage("join")
    }
  }, [])

  /* 🌱 Wake backend in background without hanging UI */
  useEffect(() => {
    let done = false
    const finish = () => {
      if (!done) {
        done = true
        setBooting(false)
        try { sessionStorage.setItem("educa_booted", "true") } catch {}
      }
    }

    const slowTimer = setTimeout(() => {
      setBootMsg("Bas thodi si der aur... 🌱")
    }, 1500)

    const hardTimeout = setTimeout(finish, 2000)

    fetch(`${import.meta.env.VITE_API_URL}/health`)
      .catch(() => {})
      .finally(finish)

    return () => { clearTimeout(slowTimer); clearTimeout(hardTimeout) }
  }, [])



  const renderPage = () => {
    try {
      if (loggedIn && role === "digital_marketing") {
        return <DigitalMarketingRouter setPage={setPage} />
      }
      switch (page) {

        // ── PUBLIC ──
        case "home":      return <Home setPage={setPage} />
        case "educaveda": return <Educaveda setPage={setPage} />
        case "services":  return <Services setPage={setPage} />
        case "store":    return <Store setPage={setPage} />
        case "cart":     return <Cart setPage={setPage} />
        case "checkout": return <Checkout setPage={setPage} />
        case "orders":   return loggedIn ? <SellerOrders setPage={setPage} /> : <Login setPage={setPage} />
        case "password-help": return <PasswordHelp setPage={setPage} />
        case "login":    return <Login setPage={setPage} initialMode="login" />
        case "signup":   return <Login setPage={setPage} initialMode="signup" />
        case "dm-router": {
          if (!loggedIn) return <Login setPage={setPage} initialMode="login" />
          if (!["digital_marketing", "admin"].includes(role)) return <Unauth />
          return <DigitalMarketingRouter setPage={setPage} />
        }
        case "join":     return <JoinRequest setPage={setPage} />

        // ── COMMON LOGGED-IN ──
        case "my-profile":
          if (!loggedIn) return <Login setPage={setPage} />
          return <MyProfile />

        case "my-users":
          if (!loggedIn) return <Login setPage={setPage} />
          return <MyCreatedUsers />

        case "my-network":
          if (!loggedIn) return <Login setPage={setPage} />
          return <MyNetwork />

        case "coin-wallet":
          if (!loggedIn) return <Login setPage={setPage} />
          return <CoinWallet />

        case "my-commission":
          if (!loggedIn) return <Login setPage={setPage} />
          return <MyCommission />

        case "ppc-wallet":
          if (!loggedIn) return <Login setPage={setPage} />
          return <PPCWallet setPage={setPage} />

        case "vendor-panel":
          if (!loggedIn) return <Login setPage={setPage} />
          return <VendorPanel setPage={setPage} />

        case "ppc-statement":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["distributor","super_ds","seller","admin","semi_admin"].includes(role)) return <Home setPage={setPage} />
          return <PPCStatement setPage={setPage} />

        case "team-activity":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["distributor","super_ds","seller","admin"].includes(role)) return <Home setPage={setPage} />
          return <TeamActivityRadar setPage={setPage} />

        case "distributor-royalty":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "distributor") return <Home setPage={setPage} />
          return <DistributorRoyalty setPage={setPage} />

        case "admin-royalty":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Unauth />
          return <AdminRoyaltyManagement setPage={setPage} />

        case "withdrawal-request":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["vendor","distributor","super_ds","seller"].includes(role) && !safeUser?.isVendor && !(safeUser?.vendorWallet > 0))
            return <div style={{padding:24,color:"#dc2626",fontWeight:700}}>🚫 Unauthorized for Withdrawal</div>
          return <WithdrawalRequest />

        case "raise-request":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role === "admin") return <div style={{padding:24,color:"#dc2626",fontWeight:700}}>🚫 Admin cannot raise requests</div>
          return <RaiseRequest setPage={setPage} />

        case "create-seller":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["distributor","super_ds","seller"].includes(role))
            return <div style={{padding:24,color:"#dc2626",fontWeight:700}}>🚫 Unauthorized</div>
          return <CreateSeller />

        // ── ORDER PAGES ──
        case "seller-orders":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["seller","super_ds","user"].includes(role)) return <Home setPage={setPage} />
          return <SellerOrders setPage={setPage} />

        case "distributor-orders":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "distributor") return <Home setPage={setPage} />
          return <DistributorOrders />

        // ── DASHBOARD ──
        case "dashboard":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role === "digital_marketing") return <DigitalMarketingRouter setPage={setPage} />
          if (role === "vendor") return <VendorPanel setPage={setPage} />
          if (role === "seller" || role === "super_ds" || role === "user") return <SellerDashboard setPage={setPage} />
          if (role === "distributor") return <DistributorDashboard setPage={setPage} />
          if (role === "admin" || role === "semi_admin") return <Admin setPage={setPage} />
          return <Home setPage={setPage} />

        // ── ADMIN PAGES ──
        case "admin":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Unauth />
          return <Admin setPage={setPage} />

        case "admin-add-product":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "admin") return <Unauth />
          return <AdminAddProduct setPage={setPage} />

        case "admin-network":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Unauth />
          return <AdminNetworkView />

        case "admin-products":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Unauth />
          return <AdminProductList setPage={setPage} />

        case "admin-users":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Unauth />
          return <AdminUsers />

        case "admin-password-reset":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "admin") return <Home setPage={setPage} />
          return <AdminPasswordReset />

        case "admin-requests":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Unauth />
          return <AdminRequests />

        case "admin-requests-history":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Unauth />
          return <AdminRequestsHistory />

        case "email-settings":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "admin") return <Unauth />
          return <AdminEmailSettings />

        case "admin-ppc-settings":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Unauth />
          return <AdminPPCSettings />

        case "admin-reward-claims":
        case "admin-withdrawal-management":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "admin") return <Unauth />
          return <AdminWithdrawalManagement />

        case "admin-orders":
          if (!loggedIn) return <Login setPage={setPage} />
          if (!["admin", "semi_admin"].includes(role)) return <Home setPage={setPage} />
          return <AdminOrders />

        // ── ☢️ DATA PURGE (ADMIN ONLY) ──
        case "admin-nuke":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "admin") return <Unauth />
          return <AdminNukeData />

        case "admin-invoice-settings":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "admin") return <Unauth />
          return <AdminInvoiceSettings />

        case "admin-services":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "admin") return <Unauth />
          return <AdminServices setPage={setPage} />

        case "admin-banners":
          if (!loggedIn) return <Login setPage={setPage} />
          if (role !== "admin") return <Unauth />
          return <AdminBannerManagement setPage={setPage} />

        default:
          console.log("⚠️ Unknown page:", page)
          return <Home setPage={setPage} />
      }
    } catch (err) {
      console.error("❌ Page render crash:", err)
      return (
        <div style={{ background:"#fff", padding:24, borderRadius:12, color:"#dc2626" }}>
          Page crashed. Check console.
        </div>
      )
    }
  }

  return (
    <div
      className={`min-h-screen bg-transparent selection:bg-emerald-500 selection:text-white transition-all duration-300 ease-out ${
        sidebarCollapsed ? "lg:ml-0" : "lg:ml-[230px]"
      }`}
      style={{ overflowX: "hidden", maxWidth: "100vw" }}
    >
      {(booting || loading) && <GrowthLoader subtitle={booting ? bootMsg : ""} />}
      <Navbar
        setPage={setPage}
        currentPage={page}
        cartCount={cart?.reduce((sum, item) => sum + (item.qty || 1), 0) || 0}
        pageBadge={pageBadge}
        noBottomMargin={page === "home"}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={toggleCollapse}
      />
      {page === "home" && <HeroBanner setPage={setPage} />}
      <main className={page === "home" || page === "store" ? "w-full p-0 m-0 overflow-hidden" : "p-2 sm:p-6 pb-28 sm:pb-12 max-w-[1400px] mx-auto"}>
        <ErrorBoundary>
          <Suspense fallback={<PageSkeleton />}>
            {renderPage()}
          </Suspense>
        </ErrorBoundary>
      </main>
    </div>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <StoreProvider>
          <NotificationProvider>
            <ErrorBoundary>
              <AppContent />
            </ErrorBoundary>
          </NotificationProvider>
        </StoreProvider>
      </AuthProvider>
    </ThemeProvider>
  )
}

