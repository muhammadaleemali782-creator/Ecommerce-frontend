import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react"
import { useAuth } from "./AuthContext"

const NotificationContext = createContext(null)
const API = `${import.meta.env.VITE_API_URL}/api/notifications`

/* ─────────────────────────────────────────
   PROVIDER
───────────────────────────────────────── */
export function NotificationProvider({ children }) {
  const { user, loggedIn } = useAuth() || {}
  const [notifications, setNotifications] = useState([])
  const [isOpen,        setIsOpenState]  = useState(false)
  const isOpenRef = useRef(false)
  const setIsOpen = useCallback((val) => {
    setIsOpenState(prev => {
      const next = typeof val === "function" ? val(prev) : val
      isOpenRef.current = next
      return next
    })
  }, [])
  const [setPageFn,     setSetPageFn]     = useState(null)   // App se setPage register hoga
  const pollRef = useRef(null)

  /* ── token helper ── */
  const getToken = () => localStorage.getItem("token")
  const isLoggedIn = () => !!getToken()

  /* ── unread count ── */
  const unreadCount = notifications.filter(n => !n.read).length

  /* ── Fetch all notifications from backend ── */
  const fetchNotifications = useCallback(async () => {
    if (!isLoggedIn()) return
    try {
      const res = await fetch(API, {
        headers: { Authorization: `Bearer ${getToken()}` }
      })
      if (!res.ok) return
      const data = await res.json()
      // NOTE: Android app me sound+vibration wali push notification ab
      // seedha Firebase (FCM) se aati hai — backend se, chahe app band
      // ho. Yahan se dobara trigger karna duplicate sound dega, isliye
      // hata diya gaya hai.
      if (Array.isArray(data)) setNotifications(data)
    } catch {
      /* silent fail */
    }
  }, [])

  /* ── Start 20s foreground-only polling (Free Tier friendly: pauses when tab hidden) ── */
  const startPolling = useCallback(() => {
    if (pollRef.current) clearInterval(pollRef.current)
    fetchNotifications() // immediate first fetch
    pollRef.current = setInterval(() => {
      // ✅ Panel open ya tab hidden ho to refetch skip karo
      if (!isOpenRef.current && !document.hidden) fetchNotifications()
    }, 20000)
  }, [fetchNotifications])

  const stopPolling = useCallback(() => {
    if (pollRef.current) {
      clearInterval(pollRef.current)
      pollRef.current = null
    }
  }, [])

  /* ── Auto start/stop on login/logout or user change ── */
  useEffect(() => {
    const currentUserId = user?._id || user?.id
    if (loggedIn && currentUserId && isLoggedIn()) {
      setNotifications([]) // Clear previous user's notifications immediately
      startPolling()
    } else {
      stopPolling()
      setNotifications([])
    }

    const onStorage = () => {
      if (isLoggedIn()) {
        startPolling()
      } else {
        stopPolling()
        setNotifications([])
      }
    }
    const onVisibility = () => {
      if (!document.hidden && isLoggedIn()) fetchNotifications()
    }
    window.addEventListener("storage", onStorage)
    document.addEventListener("visibilitychange", onVisibility)
    return () => {
      window.removeEventListener("storage", onStorage)
      document.removeEventListener("visibilitychange", onVisibility)
      stopPolling()
    }
  }, [loggedIn, user?._id, user?.id, startPolling, stopPolling, fetchNotifications])

  /* ── Delete single notification (on click/open) ── */
  const deleteNotif = useCallback(async (id) => {
    setNotifications(prev => prev.filter(n => n._id !== id))
    try {
      await fetch(`${API}/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` }
      })
    } catch {}
  }, [])

  /* ── Mark all as read ── */
  const markAllRead = useCallback(async () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })))
    try {
      await fetch(`${API}/mark-read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${getToken()}` }
      })
    } catch {}
  }, [])

  /* ── Clear all notifications ── */
  const clearAll = useCallback(async () => {
    setNotifications([])
    try {
      await fetch(`${API}/clear/all`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${getToken()}` }
      })
    } catch {}
  }, [])

  /* ── Click notification → redirect + delete ── */
  const handleNotifClick = useCallback(async (notif) => {
    // 1. Delete from backend + UI immediately
    await deleteNotif(notif._id)

    // 2. Close panel
    setIsOpen(false)

    // 3. Redirect to targetPage
    if (notif.targetPage && setPageFn) {
      setPageFn(notif.targetPage)
    }
  }, [deleteNotif, setPageFn])

  /* ── Register setPage from App.jsx ── */
  const registerSetPage = useCallback((fn) => {
    setSetPageFn(() => fn)
  }, [])

  /* ── Page-wise unread counts (for navbar badges) ── */
  const pageBadge = {}
  notifications.filter(n => !n.read && n.targetPage).forEach(n => {
    pageBadge[n.targetPage] = (pageBadge[n.targetPage] || 0) + 1
  })

  return (
    <NotificationContext.Provider value={{
      notifications,
      unreadCount,
      pageBadge,
      isOpen,
      setIsOpen,
      markAllRead,
      clearAll,
      deleteNotif,
      handleNotifClick,
      registerSetPage,
      fetchNotifications,
    }}>
      {children}
    </NotificationContext.Provider>
  )
}

/* ─────────────────────────────────────────
   HOOK
───────────────────────────────────────── */
export function useNotifications() {
  const ctx = useContext(NotificationContext)
  if (!ctx) throw new Error("useNotifications must be inside NotificationProvider")
  return ctx
}
