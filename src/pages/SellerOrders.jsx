import { useEffect, useState } from "react"
import { useAuth } from "../context/AuthContext"
import { useTheme } from "../context/ThemeContext"
import InvoiceModal from "../components/InvoiceModal"
import EducaLogo from "../components/EducaLogo"
import InlineLoader from "../components/InlineLoader"
import { CardSkeleton, StatCardSkeleton } from "../components/Skeleton"

const STAGES = [
  { key: "pending",       label: "Order Placed",  icon: "\u{1F6D2}", desc: "Processing" },
  { key: "dist_approved", label: "Under Review",  icon: "\u2705",      desc: "Verification" },
  { key: "confirmed",     label: "Confirmed",     icon: "\u{1F389}", desc: "Order confirm!" },
]

// 4-Stage Flow: Placed -> Distributor -> Vendor -> Admin Final
const STAGES_SELLER = [
  { key: "pending",         label: "Order Placed",      icon: "\u{1F6D2}", desc: "Distributor ke paas" },
  { key: "dist_approved",   label: "Dist. Approved",    icon: "\u{1F3E2}", desc: "Next Verification" },
  { key: "vendor_approved", label: "Vendor Approved",   icon: "\u{1F6CD}", desc: "Admin ke paas" },
  { key: "confirmed",       label: "Admin Confirmed",   icon: "\u{1F389}", desc: "Order confirm!" },
]

const STAGE_INDEX = {
  pending:              0,
  dist_approved:        1,
  distributor_approved: 1,
  vendor_approved:      2,
  confirmed:            3,
  rejected:             -1,
}

function OrderStageBar({ status, isUser, requiresVendorApproval }) {
  const normalizedStatus = status === "distributor_approved" ? "dist_approved" : status
  const stages = isUser
    ? STAGES
    : requiresVendorApproval
      ? STAGES_SELLER
      : STAGES_SELLER.filter(s => s.key !== "vendor_approved")

  const displayStatus = isUser
    ? (["pending", "dist_approved", "distributor_approved", "vendor_approved"].includes(normalizedStatus) ? "pending" : normalizedStatus)
    : normalizedStatus

  const activeKeys = stages.map(s => s.key)
  const currentIdx = displayStatus === "rejected" ? -1 : Math.max(0, activeKeys.indexOf(displayStatus))

  if (displayStatus === "rejected") {
    return (
      <div className="flex items-center gap-2 text-red-600 text-sm">
        <span className="text-lg">❌</span>
        <span className="font-medium">Order Reject Ho Gaya</span>
      </div>
    )
  }

  return (
    <div className="flex items-center gap-1">
      {stages.map((stage, idx) => (
        <div key={stage.key} className="flex items-center">
          <div className="flex flex-col items-center">
            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold border-2 transition-all ${
              idx < currentIdx   ? "bg-green-500 border-green-500 text-white" :
              idx === currentIdx ? "bg-blue-500 border-blue-500 text-white animate-pulse" :
                                   "bg-white border-gray-300 text-gray-400"
            }`}>
              {idx < currentIdx ? "✓" : stage.icon}
            </div>
            <p className={`text-xs mt-1 text-center w-20 ${
              idx === currentIdx ? "text-blue-600 font-medium" :
              idx < currentIdx   ? "text-green-600" : "text-gray-400"
            }`}>
              {stage.label}
            </p>
          </div>
          {idx < STAGES.length - 1 && (
            <div className={`h-0.5 w-8 mx-1 mb-4 ${idx < currentIdx ? "bg-green-500" : "bg-gray-200"}`} />
          )}
        </div>
      ))}
    </div>
  )
}

export default function SellerOrders() {
  const { user } = useAuth()
  const { isDark } = useTheme() || {}
  const isUser = user?.role === "user"

  const getCachedOrders = () => {
    try {
      const raw = sessionStorage.getItem("educa_seller_orders_cache")
      return raw ? JSON.parse(raw) : null
    } catch { return null }
  }
  const cached = getCachedOrders()

  const [orders,  setOrders]  = useState(() => cached?.data || [])
  const [loading, setLoading] = useState(() => !cached)
  const [invoice, setInvoice] = useState(null)

  const load = async (silent = false) => {
    try {
      if (!silent) setLoading(true)
      const token = localStorage.getItem("token")
      const res   = await fetch(`${import.meta.env.VITE_API_URL}/orders/mine?limit=50`, {
        headers: { Authorization: `Bearer ${token}` }
      })
      const data = await res.json()
      const arr = Array.isArray(data) ? data : []
      setOrders(arr)
      try {
        sessionStorage.setItem("educa_seller_orders_cache", JSON.stringify({ data: arr, _ts: Date.now() }))
      } catch (_) {}
    } catch (err) {
      setOrders([])
    } finally {
      if (!silent) setLoading(false)
    }
  }

  useEffect(() => {
    if (cached?.data) {
      const isFresh = cached._ts && (Date.now() - cached._ts < 20000)
      load(isFresh)
    } else {
      load(false)
    }
  }, [])

  const fmt = (n) => Number(n || 0).toLocaleString("en-IN")

  const safeOrders = Array.isArray(orders) ? orders : []

  // User ke liye simplified counts
  const counts = isUser ? {
    pending:   safeOrders.filter(o => ["pending","distributor_approved"].includes(o.status)).length,
    confirmed: safeOrders.filter(o => o.status === "confirmed").length,
    rejected:  safeOrders.filter(o => o.status === "rejected").length,
  } : {
    pending:              safeOrders.filter(o => o.status === "pending").length,
    distributor_approved: safeOrders.filter(o => o.status === "distributor_approved").length,
    confirmed:            safeOrders.filter(o => o.status === "confirmed").length,
    rejected:             safeOrders.filter(o => o.status === "rejected").length,
  }

  if (loading) {
    return (
      <div className="p-6 space-y-6">
        <div className="h-8 w-44 bg-stone-200 dark:bg-white/10 animate-pulse rounded-xl" />
        <StatCardSkeleton count={4} />
        <CardSkeleton count={4} />
      </div>
    )
  }

  return (
    <div className="p-6 space-y-6">
      <h1 className="text-2xl font-bold">📦 My Orders</h1>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-4">
          <p className="text-xs text-gray-500">⏳ {isUser ? "Pending" : "Dist. Pending"}</p>
          <p className="text-2xl font-bold text-yellow-700">{counts.pending}</p>
        </div>
        {!isUser && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4">
            <p className="text-xs text-gray-500">🔵 Admin Pending</p>
            <p className="text-2xl font-bold text-blue-700">{counts.distributor_approved}</p>
          </div>
        )}
        <div className="bg-green-50 border border-green-200 rounded-xl p-4">
          <p className="text-xs text-gray-500">✅ Confirmed</p>
          <p className="text-2xl font-bold text-green-700">{counts.confirmed}</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-4">
          <p className="text-xs text-gray-500">❌ Rejected</p>
          <p className="text-2xl font-bold text-red-700">{counts.rejected}</p>
        </div>
      </div>

      {/* Orders */}
      {safeOrders.length === 0 ? (
        <div className="bg-white rounded-xl p-8 text-center text-gray-400">Koi order nahi mila</div>
      ) : (
        <div className="space-y-4">
          {safeOrders.map(order => (
            <div key={order._id} className={`rounded-2xl p-5 space-y-4 border transition-all ${
              isDark
                ? "bg-[#111417] border-white/[0.08] shadow-lg shadow-black/40"
                : "bg-white border-stone-200 shadow-sm"
            }`}>

              {/* Header */}
              <div className="flex justify-between items-start">
                <div>
                  <p className="font-mono text-xs text-gray-400">#{order._id.slice(-6)}</p>
                  <p className="font-bold text-lg">
                    ₹{fmt(order.total)}
                    {(order.discountTotal || 0) > 0 && (
                      <span className="ml-2 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                        🏷️ Discount −₹{fmt(order.discountTotal)}
                      </span>
                    )}
                  </p>
                  {["seller", "super_ds", "admin", "semi_admin"].includes(user?.role) && (order.drpGrossTotal || 0) > 0 && (
                    <div className="text-[11px] font-mono text-emerald-600 font-bold mt-0.5">
                      💵 DRP: ₹{fmt(order.drpNetTotal ?? Math.max(0, order.drpGrossTotal - (order.discountTotal || 0)))}
                      {(order.discountTotal || 0) > 0 ? ` (₹${fmt(order.drpGrossTotal)} − ₹${fmt(order.discountTotal)} disc)` : ""}
                    </div>
                  )}
                  <div className={`text-base font-bold ${isDark ? "text-stone-100" : "text-gray-900"}`}>
                    {order.customerFullName || order.userId?.fullName || order.customerName || "Customer"}
                  </div>
                  {order.customerName && order.customerName !== (order.customerFullName || order.userId?.fullName) && (
                    <div className="text-xs font-mono font-semibold text-sky-600">
                      🆔 {order.customerName}
                    </div>
                  )}
                  <p className="text-xs text-gray-500 mt-0.5">📞 {order.phone || "—"}</p>
                  {order.onBehalfOfName && (
                    <div style={{ marginTop:5, padding:"4px 10px", background:"#fffbeb", borderRadius:6, border:"1px solid #fcd34d", fontSize:11, color:"#92400e" }}>
                      📋 <strong>{order.placedByName}</strong> ({order.placedByRole}) ne <strong>{order.onBehalfOfName}</strong> {order.onBehalfOfFullName && `(${order.onBehalfOfFullName})`} ({order.onBehalfOfRole}) ke liye lagaya
                    </div>
                  )}
                </div>
                <div className="text-right text-xs text-gray-400">
                  {new Date(order.createdAt).toLocaleDateString("en-IN")}
                  <div className="mt-1 font-medium text-stone-600">
                    Dist: {order.distributorId?.fullName || order.distributorId?.name || "—"} {order.distributorId?.name && order.distributorId?.fullName ? `(🆔 ${order.distributorId.name})` : ''}
                  </div>
                  {/* 🧾 Invoice Button */}
                  <button onClick={() => setInvoice(order)}
                    style={{ marginTop:8, padding:"5px 12px", borderRadius:8, border:"1px solid #e2e8f0",
                      background:"#f8fafc", color:"#475569", fontWeight:700, fontSize:11, cursor:"pointer" }}>
                    🧾 Invoice
                  </button>
                </div>
              </div>

              {/* Stage Tracker */}
              <div className="overflow-x-auto pb-1">
                <OrderStageBar
                  status={isUser ? (order.displayStatus || order.status) : order.status}
                  isUser={isUser}
                  requiresVendorApproval={Boolean(order.requiresVendorApproval)}
                />
              </div>

              {/* Rejected info — user ke liye simple message */}
              {(isUser ? (order.displayStatus || order.status) : order.status) === "rejected" && (
                <div className="bg-red-50 rounded p-2 text-xs text-red-600">
                  ❌ {isUser ? "Aapka order reject ho gaya" : `Rejected by: ${order.rejectedBy}`}
                </div>
              )}

              {/* ⭐ DISTRIBUTOR NOTE — sirf tab dikhao jab distributorNoteVisible = true */}
              {order.distributorNote && order.distributorNoteVisible && (
                <div className="bg-blue-50 rounded-lg p-3 text-sm text-blue-700 flex items-start gap-2">
                  <span>📦</span>
                  <div>
                    <p className="font-medium text-xs text-blue-500 mb-0.5">Distributor ka Note:</p>
                    <p>{order.distributorNote}</p>
                  </div>
                </div>
              )}

              {/* ⭐ ADMIN NOTE — sirf tab dikhao jab adminNoteVisible = true */}
              {order.adminNote && order.adminNoteVisible && (
                <div className="bg-purple-50 rounded-lg p-3 text-sm text-purple-700 flex items-start gap-2">
                  <span>👑</span>
                  <div>
                    <p className="font-medium text-xs text-purple-500 mb-0.5">Admin ka Note:</p>
                    <p>{order.adminNote}</p>
                  </div>
                </div>
              )}

              {/* Items — role-based PPC display */}
              {order.items?.length > 0 && (
                <div className="border-t pt-3">
                  <p className="text-xs text-gray-500 mb-2">Items:</p>
                  <div className="space-y-2">
                    {order.items.map((item, i) => {
                      const qty = item.qty || item.quantity || 1
                      const ppc = item.ppcReward || 0
                      return (
                        <div key={i} style={{ background: isDark ? "#181c20" : "#f8fafc", borderRadius:10, padding:"8px 12px", border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0"}` }}>
                          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                            {/* ✅ Product Name — sab ko dikhao */}
                            <span style={{ fontWeight:600, fontSize:13, color: isDark ? "#f1f5f9" : "#1e293b" }}>
                              {item.title || item.name || "Product"} × {qty}
                            </span>
                            <span style={{ fontWeight:700, fontSize:13, color:"#16a34a" }}>
                              ₹{fmt((item.price || 0) * qty)}
                            </span>
                          </div>
                          {/* ✅ PPC — sirf Super DS / Distributor / Admin ko dikhao (DS & User se hide) */}
                          {["super_ds", "distributor", "admin"].includes(user?.role) && ppc > 0 && (
                            <div style={{ marginTop:4, display:"flex", alignItems:"center", gap:4 }}>
                              <span style={{ fontSize:10, background:"#7c3aed", color:"#fff", borderRadius:99, padding:"1px 7px", fontWeight:700 }}>
                                💎 {ppc} PPC
                              </span>
                              <span style={{ fontSize:10, color:"#7c3aed" }}>is item ki sale par</span>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

            </div>
          ))}
        </div>
      )}

      {/* Invoice Modal */}
      {invoice && <InvoiceModal order={invoice} onClose={() => setInvoice(null)} viewerRole={isUser ? "user" : (user?.role || "seller")} />}
    </div>
  )
}
