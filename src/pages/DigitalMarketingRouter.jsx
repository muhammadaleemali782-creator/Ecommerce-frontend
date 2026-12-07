import { useState, useEffect, useMemo } from "react"
import { useAuth } from "../context/AuthContext"
import { useTheme } from "../context/ThemeContext"
import { getRoleLabel } from "../utils/roleLabels"

const ROLE_META = {
  distributor: { icon: "🏢", label: "Distributor", badge: "bg-sky-500/20 text-sky-300 border-sky-500/40" },
  super_ds:    { icon: "⭐", label: "Super DS",    badge: "bg-amber-500/20 text-amber-300 border-amber-500/40" },
  seller:      { icon: "🛒", label: "Direct Seller (DS)", badge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40" },
  user:        { icon: "👤", label: "User",        badge: "bg-violet-500/20 text-violet-300 border-violet-500/40" },
}

export default function DigitalMarketingRouter() {
  const { user, logout } = useAuth() || {}
  const { theme } = useTheme() || { theme: "dark" }
  const isDark = theme === "dark"
  const token = localStorage.getItem("token")

  const [queue, setQueue] = useState([])
  const [targets, setTargets] = useState([])
  const [loading, setLoading] = useState(true)
  const [routingMap, setRoutingMap] = useState({})
  const [selectedIds, setSelectedIds] = useState([])
  const [quickTargetId, setQuickTargetId] = useState("")

  const [queueSearch, setQueueSearch] = useState("")
  const [targetSearch, setTargetSearch] = useState("")
  const [targetRoleFilter, setTargetRoleFilter] = useState("all")

  const [busyId, setBusyId] = useState(null)
  const [bulkBusy, setBulkBusy] = useState(false)
  const [toast, setToast] = useState(null)
  const [recentRoutes, setRecentRoutes] = useState([])

  const showToast = (msg, type = "success") => {
    setToast({ msg, type })
    setTimeout(() => setToast(null), 5000)
  }

  const fetchData = async () => {
    setLoading(true)
    try {
      const headers = { Authorization: `Bearer ${token}` }
      const [qRes, tRes] = await Promise.all([
        fetch(`${import.meta.env.VITE_API_URL}/api/digital-marketing/queue`, { headers }),
        fetch(`${import.meta.env.VITE_API_URL}/api/digital-marketing/targets`, { headers }),
      ])
      const qData = await qRes.json()
      const tData = await tRes.json()
      if (qData?.success) setQueue(qData.queue || [])
      if (tData?.success) setTargets(tData.targets || [])
    } catch (err) {
      showToast("Data load nahi ho paya: " + err.message, "error")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchData() }, [])

  const filteredTargets = useMemo(() => {
    const q = targetSearch.trim().toLowerCase()
    return targets.filter(t => {
      if (targetRoleFilter !== "all" && t.role !== targetRoleFilter) return false
      if (!q) return true
      return (
        (t.name || "").toLowerCase().includes(q) ||
        (t.fullName || "").toLowerCase().includes(q) ||
        (t.phone || "").toLowerCase().includes(q) ||
        (t.email || "").toLowerCase().includes(q)
      )
    })
  }, [targets, targetRoleFilter, targetSearch])

  const filteredQueue = useMemo(() => {
    const q = queueSearch.trim().toLowerCase()
    if (!q) return queue
    return queue.filter(u =>
      (u.name || "").toLowerCase().includes(q) ||
      (u.fullName || "").toLowerCase().includes(q) ||
      (u.email || "").toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q)
    )
  }, [queue, queueSearch])

  const roleCounts = useMemo(() => {
    const counts = { distributor: 0, super_ds: 0, seller: 0, user: 0 }
    for (const t of targets) {
      if (counts[t.role] !== undefined) counts[t.role]++
    }
    return counts
  }, [targets])

  const selectedQuickTarget = useMemo(
    () => targets.find(t => String(t._id) === String(quickTargetId)) || null,
    [targets, quickTargetId]
  )

  const handleAssignSingle = async (queueUserId, explicitTargetId) => {
    const targetId = explicitTargetId || routingMap[queueUserId] || quickTargetId
    if (!targetId) {
      return showToast("Pehle target sponsor (DS / Super DS / Distributor / User) select karein!", "error")
    }

    setBusyId(queueUserId)
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/digital-marketing/route-user/${queueUserId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ newParentId: targetId }),
      })
      const data = await res.json()
      if (!res.ok || !data?.success) {
        return showToast(data?.message || "Assign failed", "error")
      }
      showToast(data.message || "✅ User assigned!", "success")
      setRecentRoutes(prev => [{ oldName: data.oldName, newName: data.newName, target: data.newParent, at: new Date() }, ...prev].slice(0, 8))
      setQueue(prev => prev.filter(u => String(u._id) !== String(queueUserId)))
      setSelectedIds(prev => prev.filter(id => id !== String(queueUserId)))
      // Refresh targets in case assigned user is now eligible downstream
      fetchData()
    } catch (err) {
      showToast("Error: " + err.message, "error")
    } finally {
      setBusyId(null)
    }
  }

  const handleBulkAssign = async () => {
    if (!selectedIds.length) return showToast("Kam se kam ek user checkbox select karein", "error")
    if (!quickTargetId) return showToast("Upar Quick Target Sponsor select karein", "error")

    setBulkBusy(true)
    try {
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/digital-marketing/route-bulk`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ userIds: selectedIds, newParentId: quickTargetId }),
      })
      const data = await res.json()
      if (!res.ok || !data?.success) {
        return showToast(data?.message || "Bulk assign failed", "error")
      }
      showToast(data.message, "success")
      setSelectedIds([])
      fetchData()
    } catch (err) {
      showToast("Error: " + err.message, "error")
    } finally {
      setBulkBusy(false)
    }
  }

  const toggleSelect = (id) => {
    const str = String(id)
    setSelectedIds(prev => prev.includes(str) ? prev.filter(x => x !== str) : [...prev, str])
  }

  const toggleAllVisible = () => {
    const visibleIds = filteredQueue.map(u => String(u._id))
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id))
    if (allSelected) setSelectedIds(prev => prev.filter(id => !visibleIds.includes(id)))
    else setSelectedIds(prev => [...new Set([...prev, ...visibleIds])])
  }

  const cardBg = isDark ? "bg-[#111519] border-white/10 text-white" : "bg-white border-stone-200 text-stone-900"
  const subText = isDark ? "text-white/55" : "text-stone-500"

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className={`p-5 rounded-2xl border ${cardBg} flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4`}>
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="px-2.5 py-1 rounded-lg bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30 text-[11px] font-black uppercase tracking-wider">
              📣 Digital Marketing Router Only
            </span>
            <span className={`text-xs font-mono font-bold ${subText}`}>ID: {user?.name || "DM001"}</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black mt-2">
            Direct Signup Routing Desk
          </h1>
          <p className={`text-xs mt-1 ${subText}`}>
            Jo log bina referral link ke website se Sign Up karte hain, woh yahan aapke stem ke niche aate hain. Unhe 1-click me kisi bhi DS, Super DS, Distributor ya User ke niche assign karein.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={fetchData}
            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black cursor-pointer"
          >
            🔄 Refresh
          </button>
          {user?.role === "digital_marketing" && logout && (
            <button
              onClick={logout}
              className="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30 text-xs font-black cursor-pointer"
            >
              Sign Out
            </button>
          )}
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div className={`p-3.5 rounded-xl border text-xs font-bold ${
          toast.type === "error"
            ? "bg-red-500/15 border-red-500/40 text-red-300"
            : "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
        }`}>
          {toast.msg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        <div className={`p-3.5 rounded-xl border ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase ${subText}`}>Pending Queue</div>
          <div className="text-2xl font-black text-fuchsia-400 mt-1">{queue.length}</div>
        </div>
        <div className={`p-3.5 rounded-xl border ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase ${subText}`}>🏢 Distributors</div>
          <div className="text-xl font-black text-sky-400 mt-1">{roleCounts.distributor}</div>
        </div>
        <div className={`p-3.5 rounded-xl border ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase ${subText}`}>⭐ Super DS</div>
          <div className="text-xl font-black text-amber-400 mt-1">{roleCounts.super_ds}</div>
        </div>
        <div className={`p-3.5 rounded-xl border ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase ${subText}`}>🛒 Direct Sellers</div>
          <div className="text-xl font-black text-emerald-400 mt-1">{roleCounts.seller}</div>
        </div>
        <div className={`p-3.5 rounded-xl border ${cardBg}`}>
          <div className={`text-[10px] font-bold uppercase ${subText}`}>👤 Active Users</div>
          <div className="text-xl font-black text-violet-400 mt-1">{roleCounts.user}</div>
        </div>
      </div>

      {/* Quick Target Selector Bar */}
      <div className={`p-4 rounded-2xl border ${cardBg} space-y-3`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-black">🎯 Quick Target Sponsor Picker (DS / Super DS / Distributor / User)</h2>
            <p className={`text-[11px] ${subText}`}>Yahan ek target sponsor choose karein, fir niche kisi bhi row pe "⚡ Quick Assign" ya Bulk Assign dabayein.</p>
          </div>
          {selectedIds.length > 0 && (
            <button
              onClick={handleBulkAssign}
              disabled={bulkBusy || !quickTargetId}
              className="px-4 py-2 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-50 text-white text-xs font-black cursor-pointer shrink-0"
            >
              {bulkBusy ? "⏳ Assigning..." : `🚀 Bulk Assign ${selectedIds.length} User(s)`}
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5">
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: "all", label: "All" },
              { key: "super_ds", label: "⭐ Super DS" },
              { key: "seller", label: "🛒 DS" },
              { key: "distributor", label: "🏢 Dist" },
              { key: "user", label: "👤 User" },
            ].map(tab => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setTargetRoleFilter(tab.key)}
                className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer transition-all ${
                  targetRoleFilter === tab.key
                    ? "bg-emerald-600 border-emerald-500 text-white"
                    : isDark ? "bg-white/5 border-white/10 text-white/70" : "bg-stone-100 border-stone-200 text-stone-700"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={targetSearch}
            onChange={e => setTargetSearch(e.target.value)}
            placeholder="🔍 Search sponsor name / ID / phone..."
            className={`px-3 py-2 rounded-xl border text-xs outline-none ${
              isDark ? "bg-white/5 border-white/10 text-white placeholder-white/30" : "bg-stone-50 border-stone-200 text-stone-900"
            }`}
          />

          <select
            value={quickTargetId}
            onChange={e => setQuickTargetId(e.target.value)}
            className={`px-3 py-2 rounded-xl border text-xs font-bold outline-none ${
              isDark ? "bg-[#1a1f26] border-white/15 text-white" : "bg-white border-stone-300 text-stone-900"
            }`}
          >
            <option value="">-- Select Target Sponsor ({filteredTargets.length}) --</option>
            {filteredTargets.map(t => (
              <option key={t._id} value={t._id}>
                [{getRoleLabel(t.role)}] {t.fullName || t.name} ({t.name}){t.phone ? ` • ${t.phone}` : ""}
              </option>
            ))}
          </select>
        </div>

        {selectedQuickTarget && (
          <div className="px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300 font-bold">
            Active Quick Target: {ROLE_META[selectedQuickTarget.role]?.icon} {selectedQuickTarget.fullName || selectedQuickTarget.name} ({selectedQuickTarget.name}) — [{getRoleLabel(selectedQuickTarget.role)}]
          </div>
        )}
      </div>

      {/* Queue List */}
      <div className={`p-4 rounded-2xl border ${cardBg} space-y-3`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <h2 className="text-sm font-black">📥 New Direct Signups Waiting for Routing ({filteredQueue.length})</h2>
            {filteredQueue.length > 0 && (
              <button
                type="button"
                onClick={toggleAllVisible}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border cursor-pointer ${
                  isDark ? "border-white/15 text-white/70 hover:text-white" : "border-stone-300 text-stone-700"
                }`}
              >
                {filteredQueue.every(u => selectedIds.includes(String(u._id))) ? "Deselect All" : "Select All"}
              </button>
            )}
          </div>
          <input
            type="text"
            value={queueSearch}
            onChange={e => setQueueSearch(e.target.value)}
            placeholder="🔍 Search waiting users (name, mail, phone)..."
            className={`px-3 py-2 rounded-xl border text-xs outline-none sm:w-72 ${
              isDark ? "bg-white/5 border-white/10 text-white placeholder-white/30" : "bg-stone-50 border-stone-200 text-stone-900"
            }`}
          />
        </div>

        {loading ? (
          <div className="py-10 text-center text-xs opacity-60">⏳ Loading incoming direct signups...</div>
        ) : filteredQueue.length === 0 ? (
          <div className="py-10 text-center space-y-1">
            <div className="text-2xl">✅</div>
            <div className="text-sm font-black">Queue Clear Hai!</div>
            <div className={`text-xs ${subText}`}>Abhi koi naya un-assigned user wait nahi kar raha.</div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filteredQueue.map(u => {
              const uid = String(u._id)
              const rowTarget = routingMap[uid] || ""
              const isBusy = busyId === uid
              return (
                <div
                  key={uid}
                  className={`p-3.5 rounded-xl border flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
                    isDark ? "bg-white/[0.025] border-white/10" : "bg-stone-50 border-stone-200"
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(uid)}
                      onChange={() => toggleSelect(uid)}
                      className="mt-1 w-4 h-4 accent-emerald-500 cursor-pointer shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-black text-sm">{u.fullName || u.name}</span>
                        <span className="px-2 py-0.5 rounded-md bg-fuchsia-500/20 text-fuchsia-300 border border-fuchsia-500/30 font-mono text-[11px] font-bold">
                          {u.name}
                        </span>
                        <span className={`text-[11px] ${subText}`}>
                          {u.createdAt ? new Date(u.createdAt).toLocaleString() : ""}
                        </span>
                      </div>
                      <div className={`text-xs mt-1 flex flex-wrap gap-x-4 gap-y-0.5 ${subText}`}>
                        <span>📧 {u.email}</span>
                        {u.phone && <span>📱 {u.phone}</span>}
                        {u.address && <span>📍 {u.address}</span>}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <select
                      value={rowTarget}
                      onChange={e => setRoutingMap(prev => ({ ...prev, [uid]: e.target.value }))}
                      className={`px-2.5 py-2 rounded-xl border text-xs font-semibold outline-none max-w-[260px] ${
                        isDark ? "bg-[#1a1f26] border-white/15 text-white" : "bg-white border-stone-300 text-stone-900"
                      }`}
                    >
                      <option value="">Pick sponsor for this user...</option>
                      {filteredTargets.map(t => (
                        <option key={t._id} value={t._id}>
                          [{getRoleLabel(t.role)}] {t.fullName || t.name} ({t.name})
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      disabled={isBusy || (!rowTarget && !quickTargetId)}
                      onClick={() => handleAssignSingle(uid, rowTarget || quickTargetId)}
                      className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white text-xs font-black cursor-pointer"
                    >
                      {isBusy ? "⏳..." : rowTarget ? "Assign 🚀" : selectedQuickTarget ? `⚡ Assign → ${selectedQuickTarget.name}` : "Assign 🚀"}
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* Recent Route Log */}
      {recentRoutes.length > 0 && (
        <div className={`p-4 rounded-2xl border ${cardBg}`}>
          <div className="text-xs font-black uppercase tracking-wider mb-2 opacity-70">✅ Recently Assigned (Session Log)</div>
          <div className="space-y-1 text-xs">
            {recentRoutes.map((r, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-white/60">{r.oldName}</span>
                <span>→</span>
                <span className="font-mono font-bold text-emerald-400">{r.newName}</span>
                <span className={subText}>under {r.target?.fullName || r.target?.name} ({getRoleLabel(r.target?.role)})</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
