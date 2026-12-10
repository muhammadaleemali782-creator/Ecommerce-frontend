import { useEffect, useState, useMemo, useCallback } from "react"
import { useTheme } from "../context/ThemeContext"

const CATEGORY_TABS = [
  { id: "", label: "All Activity", key: "totalEvents" },
  { id: "rank_account", label: "Rank & Requests", key: "rankEvents" },
  { id: "money", label: "Money & Wallets", key: "moneyEvents" },
  { id: "order", label: "Orders", key: "orderEvents" },
  { id: "system", label: "Settings & Vendor", key: "systemEvents" },
  { id: "semi_admin_only", label: "Semi-Admin Actions", key: "semiAdminEvents" },
  { id: "db_change", label: "AI / DB & Alerts", key: "dbEvents" },
]

const actorBadgeMeta = (actorType, isSuspicious) => {
  if (isSuspicious) return { label: "UNVERIFIED / ANOMALY", cls: "bg-red-500/20 text-red-400 border-red-500/40" }
  if (actorType === "ai_or_db_script") return { label: "AI / DB Script", cls: "bg-amber-500/20 text-amber-400 border-amber-500/40" }
  if (actorType === "semi_admin") return { label: "Semi-Admin", cls: "bg-indigo-500/15 text-indigo-400 border-indigo-500/30" }
  if (actorType === "admin") return { label: "Admin", cls: "bg-sky-500/15 text-sky-400 border-sky-500/30" }
  if (actorType === "distributor") return { label: "Distributor", cls: "bg-purple-500/15 text-purple-400 border-purple-500/30" }
  if (actorType === "vendor") return { label: "Vendor", cls: "bg-teal-500/15 text-teal-400 border-teal-500/30" }
  if (actorType === "system") return { label: "System Engine", cls: "bg-teal-500/15 text-teal-400 border-teal-500/30" }
  return { label: "User / Member", cls: "bg-stone-500/15 text-stone-400 border-stone-500/30" }
}

const formatSnapshot = (obj) => {
  if (!obj || typeof obj !== "object") return ""
  return Object.entries(obj)
    .filter(([, v]) => v !== null && v !== undefined && v !== "")
    .map(([k, v]) => `${k}: ${String(v)}`)
    .join(" | ")
}

export default function AdminRequestHistory() {
  const { isDark } = useTheme()
  const [events, setEvents] = useState([])
  const [alerts, setAlerts] = useState([])
  const [summary, setSummary] = useState({ totalEvents: 0, alertCount: 0, rankEvents: 0, moneyEvents: 0, orderEvents: 0, systemEvents: 0, semiAdminEvents: 0, dbEvents: 0 })
  const [loading, setLoading] = useState(true)

  const [catFilter, setCatFilter] = useState("")
  const [statusFilter, setStatusFilter] = useState("")
  const [actorFilter, setActorFilter] = useState("")
  const [dateFilter, setDateFilter] = useState("")
  const [search, setSearch] = useState("")
  const [compactMode, setCompactMode] = useState(false)

  const loadHistory = useCallback(async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/requests/full-history`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (data && Array.isArray(data.events)) {
        setEvents(data.events)
        setAlerts(Array.isArray(data.integrityAlerts) ? data.integrityAlerts : [])
        if (data.summary) setSummary(data.summary)
      } else {
        setEvents([])
      }
    } catch (err) {
      console.error("Load audit history error:", err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadHistory()
  }, [loadHistory])

  const filteredEvents = useMemo(() => {
    const q = search.toLowerCase().trim()
    return events.filter((ev) => {
      if (catFilter === "rank_account") {
        if (!["rank", "account"].includes(ev.category)) return false
      } else if (catFilter === "semi_admin_only") {
        if (ev.actorType !== "semi_admin") return false
      } else if (catFilter === "db_change") {
        if (ev.category !== "db_change" && ev.actorType !== "ai_or_db_script" && !ev.isSuspicious) return false
      } else if (catFilter && ev.category !== catFilter) {
        return false
      }

      if (actorFilter && ev.actorType !== actorFilter) {
        return false
      }

      if (statusFilter === "flagged") {
        if (!ev.isSuspicious && ev.status !== "flagged" && ev.actorType !== "ai_or_db_script") return false
      } else if (statusFilter && ev.status !== statusFilter) {
        return false
      }

      if (dateFilter && ev.date) {
        try {
          const istDate = new Date(ev.date).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" })
          if (istDate !== dateFilter) return false
        } catch {
          return false
        }
      }

      if (q) {
        const hay = [
          ev.summary,
          ev.action,
          ev.actorName,
          ev.targetUserName,
          ev.targetEmail,
          ev.refId,
          ev.meta?.utrNumber,
          ev.meta?.orderId,
          ev.meta?.adminNote,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase()
        if (!hay.includes(q)) return false
      }

      return true
    })
  }, [events, catFilter, actorFilter, statusFilter, dateFilter, search])

  const resetFilters = () => {
    setCatFilter("")
    setActorFilter("")
    setStatusFilter("")
    setDateFilter("")
    setSearch("")
  }

  return (
    <div className="space-y-4 w-full max-w-full overflow-hidden">
      {/* Header */}
      <div className={`p-5 rounded-3xl border flex flex-col md:flex-row md:items-center justify-between gap-4 ${
        isDark ? "bg-[#121814] border-white/[0.08]" : "bg-white border-stone-200 shadow-sm"
      }`}>
        <div>
          <span className="px-2.5 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 text-[9.5px] font-black uppercase tracking-widest font-mono">
            SYSTEM &amp; MONEY AUDIT ARCHIVE
          </span>
          <h1 className={`text-xl sm:text-2xl font-black uppercase tracking-tight mt-1 ${
            isDark ? "text-white" : "text-stone-900"
          }`}>
            Complete History &amp; Integrity Log
          </h1>
          <p className={`text-xs mt-0.5 ${isDark ? "text-stone-400" : "text-stone-600"}`}>
            Kab kya hua: Rank requests, Admin overrides, Money/Wallets (Rs &amp; PPC), Orders, Resets aur Direct DB / AI changes.
          </p>
        </div>

        <button
          type="button"
          onClick={loadHistory}
          disabled={loading}
          className={`px-4 py-2 rounded-2xl text-xs font-black border cursor-pointer transition-all self-start md:self-auto ${
            isDark
              ? "bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-stone-200"
              : "bg-stone-100 hover:bg-stone-200 border-stone-300 text-stone-800"
          }`}
        >
          {loading ? "Scanning..." : "\u{1F504} Refresh Audit"}
        </button>
      </div>

      {/* Integrity Banner */}
      {alerts.length > 0 ? (
        <div className="p-4 rounded-2xl border bg-red-500/10 border-red-500/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs space-y-0.5">
            <div className="font-black text-red-400 uppercase tracking-wide">
              {"\u{1F6A8}"} {alerts.length} Unverified Rank / Wallet / Direct-DB Anomal{alerts.length === 1 ? "y" : "ies"} Detected
            </div>
            <div className={isDark ? "text-stone-300" : "text-stone-700"}>
              Database mein aisa data mila hai jo normal Request ya Order flow se match nahi karta.
            </div>
          </div>
          <button
            type="button"
            onClick={() => { setCatFilter("db_change"); setStatusFilter("flagged") }}
            className="px-3.5 py-2 rounded-xl bg-red-500 text-white text-xs font-black cursor-pointer hover:brightness-110 shrink-0"
          >
            Inspect Alerts ({alerts.length})
          </button>
        </div>
      ) : !loading && (
        <div className={`px-4 py-3 rounded-2xl border text-xs font-bold flex items-center gap-2 ${
          isDark ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-400" : "bg-emerald-50 border-emerald-200 text-emerald-800"
        }`}>
          <span>{"\u2705"}</span>
          <span>Live DB Integrity Clean: Sab DS / Super DS / Distributor ranks, Wallets &amp; Confirmed Orders verified hain (0 anomalies).</span>
        </div>
      )}

      {/* Category Tabs */}
      <div className="flex flex-wrap gap-2">
        {CATEGORY_TABS.map((t) => {
          const active = catFilter === t.id
          const count = summary[t.key] ?? 0
          const isAlertTab = t.id === "db_change" && alerts.length > 0
          return (
            <button
              key={t.id || "all"}
              type="button"
              onClick={() => setCatFilter(t.id)}
              className={`px-3.5 py-2 rounded-2xl text-xs font-black border cursor-pointer transition-all flex items-center gap-1.5 ${
                active
                  ? "bg-gradient-to-r from-amber-500 to-orange-500 text-black border-transparent shadow-sm"
                  : isAlertTab
                    ? "bg-red-500/15 border-red-500/40 text-red-400 hover:bg-red-500/25"
                    : isDark
                      ? "bg-[#111713] border-white/[0.08] text-stone-300 hover:border-white/20"
                      : "bg-white border-stone-200 text-stone-700 hover:bg-stone-50"
              }`}
            >
              <span>{t.label}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                active ? "bg-black/20 text-black" : isDark ? "bg-white/10 text-stone-300" : "bg-stone-100 text-stone-700"
              }`}>
                {count}
              </span>
            </button>
          )
        })}
      </div>

      {/* Filters */}
      <div className={`p-4 rounded-3xl border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 ${
        isDark ? "bg-[#111713] border-white/[0.08]" : "bg-white border-stone-200 shadow-sm"
      }`}>
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search name, ID, Order #, UTR, note..."
          className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold border focus:outline-none ${
            isDark ? "bg-black/40 border-white/10 text-white placeholder:text-stone-500" : "bg-stone-50 border-stone-300 text-stone-900"
          }`}
        />

        <select
          value={actorFilter}
          onChange={(e) => setActorFilter(e.target.value)}
          className={`px-3 py-2.5 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none ${
            isDark ? "bg-black/40 border-white/10 text-white" : "bg-stone-50 border-stone-300 text-stone-900"
          }`}
        >
          <option value="">All Actors</option>
          <option value="semi_admin">Semi-Admin Only</option>
          <option value="admin">Admin Only</option>
          <option value="distributor">Distributor</option>
          <option value="system">System Engine</option>
          <option value="ai_or_db_script">AI / DB Script</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={`px-3 py-2.5 rounded-xl text-xs font-bold border cursor-pointer focus:outline-none ${
            isDark ? "bg-black/40 border-white/10 text-white" : "bg-stone-50 border-stone-300 text-stone-900"
          }`}
        >
          <option value="">All Status</option>
          <option value="approved">Approved / Credited</option>
          <option value="rejected">Rejected</option>
          <option value="info">System / Request / Edit</option>
          <option value="flagged">Flagged / AI-DB</option>
        </select>

        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className={`px-3 py-2.5 rounded-xl text-xs font-semibold border cursor-pointer focus:outline-none ${
            isDark ? "bg-black/40 border-white/10 text-white" : "bg-stone-50 border-stone-300 text-stone-900"
          }`}
        />

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCompactMode((v) => !v)}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-black border cursor-pointer flex-1 sm:flex-none ${
              compactMode
                ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-400"
                : isDark
                  ? "bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-stone-300"
                  : "bg-stone-100 hover:bg-stone-200 border-stone-300 text-stone-800"
            }`}
          >
            {compactMode ? "1-Line View: ON" : "1-Line View: OFF"}
          </button>
          <button
            type="button"
            onClick={resetFilters}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-black border cursor-pointer ${
              isDark ? "bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-stone-300" : "bg-stone-100 hover:bg-stone-200 border-stone-300 text-stone-800"
            }`}
          >
            Clear ({filteredEvents.length})
          </button>
        </div>
      </div>

      {/* Timeline */}
      {loading ? (
        <div className="text-center py-14 text-stone-400 text-xs font-mono animate-pulse">
          Auditing database history, wallets &amp; rank logs...
        </div>
      ) : filteredEvents.length === 0 ? (
        <div className={`p-10 text-center rounded-3xl border ${
          isDark ? "bg-[#111713] border-white/[0.08]" : "bg-white border-stone-200"
        }`}>
          <div className="text-2xl mb-1">{"\u{1F4DC}"}</div>
          <div className="text-sm font-bold">No audit entries match current filters</div>
        </div>
      ) : compactMode ? (
        <div className={`rounded-2xl border overflow-hidden divide-y ${
          isDark ? "bg-[#111713] border-white/[0.08] divide-white/[0.06]" : "bg-white border-stone-200 divide-stone-100"
        }`}>
          {filteredEvents.map((ev) => {
            const beforeText = formatSnapshot(ev.before)
            const afterText = formatSnapshot(ev.after)
            const tel = ev.meta?.securityTelemetry || ev.meta || {}
            const dt = ev.date
              ? new Date(ev.date).toLocaleString("en-IN", {
                  timeZone: "Asia/Kolkata",
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                  hour12: true,
                })
              : "-"
            return (
              <div key={ev.id} className="px-3.5 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono">
                <div className="flex flex-wrap items-center gap-2 min-w-0 flex-1">
                  <span className="text-stone-400 shrink-0">{dt}</span>
                  <span className={`font-bold shrink-0 ${ev.isSuspicious ? "text-red-400" : "text-sky-400"}`}>
                    [{ev.actorName || ev.actorType}]
                  </span>
                  <span className={`truncate ${isDark ? "text-stone-100" : "text-stone-900"}`}>
                    {ev.summary}
                  </span>
                  {(beforeText || afterText) && (
                    <span className="text-emerald-400 shrink-0">
                      ({beforeText || "-"} {"->"} {afterText || "-"})
                    </span>
                  )}
                  {(tel.deviceLabel || tel.locationLabel) && (
                    <span className="text-[10px] text-amber-400 shrink-0">
                      {tel.deviceModel || tel.deviceLabel}{tel.locationLabel ? ` | ${tel.locationLabel}` : ""}
                    </span>
                  )}
                </div>
                {(ev.amountRupees > 0 || ev.amountPPC > 0) && (
                  <span className="text-emerald-400 font-black shrink-0">
                    {ev.amountRupees > 0 ? `Rs.${Number(ev.amountRupees).toLocaleString("en-IN")}` : `${ev.amountPPC} PPC`}
                  </span>
                )}
              </div>
            )
          })}
        </div>
      ) : (
        <div className="space-y-2.5">
          {filteredEvents.map((ev) => {
            const actor = actorBadgeMeta(ev.actorType, ev.isSuspicious)
            const beforeText = formatSnapshot(ev.before)
            const afterText = formatSnapshot(ev.after)
            const tel = ev.meta?.securityTelemetry || (ev.meta?.deviceLabel || ev.meta?.locationLabel || ev.meta?.clientIP ? ev.meta : null)
            const leftBorder = ev.isSuspicious
              ? "border-l-4 border-l-red-500"
              : ev.actorType === "ai_or_db_script"
                ? "border-l-4 border-l-amber-500"
                : ev.status === "approved"
                  ? "border-l-4 border-l-emerald-500"
                  : ev.status === "rejected"
                    ? "border-l-4 border-l-rose-500"
                    : "border-l-4 border-l-sky-500"

            return (
              <div
                key={ev.id}
                className={`rounded-2xl border p-4 space-y-2 ${leftBorder} ${
                  isDark ? "bg-[#111713] border-white/[0.08]" : "bg-white border-stone-200 shadow-xs"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
                      <span className={`px-2 py-0.5 rounded-md border font-bold uppercase ${actor.cls}`}>
                        {actor.label}
                      </span>
                      <span className={`px-2 py-0.5 rounded-md border uppercase ${
                        isDark ? "bg-white/[0.05] border-white/10 text-stone-300" : "bg-stone-100 border-stone-200 text-stone-700"
                      }`}>
                        {ev.category}
                      </span>
                      {ev.targetUserName && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-500/10 border border-blue-500/25 text-blue-400 font-bold">
                          Target: {ev.targetUserName}
                        </span>
                      )}
                      {ev.actorName && (
                        <span className={isDark ? "text-stone-400" : "text-stone-500"}>
                          by <b>{ev.actorName}</b>
                        </span>
                      )}
                    </div>

                    <div className={`text-xs sm:text-sm font-bold break-words ${
                      ev.isSuspicious ? "text-red-400" : isDark ? "text-stone-100" : "text-stone-900"
                    }`}>
                      {ev.summary}
                    </div>
                  </div>

                  {/* Money / PPC & Timestamp */}
                  <div className="text-right shrink-0 space-y-1">
                    {(ev.amountRupees > 0 || ev.amountPPC > 0) && (
                      <div className="flex items-center justify-end gap-1.5 flex-wrap">
                        {ev.amountRupees > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-xs font-black font-mono">
                            {"\u20B9"}{Number(ev.amountRupees).toLocaleString("en-IN")}
                          </span>
                        )}
                        {ev.amountPPC > 0 && (
                          <span className="px-2 py-0.5 rounded-lg bg-blue-500/15 border border-blue-500/30 text-blue-400 text-xs font-black font-mono">
                            {ev.amountPPC} PPC
                          </span>
                        )}
                      </div>
                    )}
                    <div className={`text-[10.5px] font-mono ${isDark ? "text-stone-400" : "text-stone-500"}`}>
                      {ev.date
                        ? new Date(ev.date).toLocaleString("en-IN", {
                            timeZone: "Asia/Kolkata",
                            day: "2-digit",
                            month: "short",
                            year: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                            hour12: true,
                          })
                        : "-"}
                    </div>
                  </div>
                </div>

                {(beforeText || afterText || ev.meta?.utrNumber || ev.meta?.adminNote || tel) && (
                  <div className={`pt-2 border-t text-[11px] font-mono flex flex-wrap gap-x-4 gap-y-1 ${
                    isDark ? "border-white/[0.06] text-stone-400" : "border-stone-100 text-stone-600"
                  }`}>
                    {beforeText && <span>Before: <b className={isDark ? "text-stone-200" : "text-stone-800"}>{beforeText}</b></span>}
                    {afterText && <span>After: <b className={isDark ? "text-emerald-400" : "text-emerald-700"}>{afterText}</b></span>}
                    {ev.meta?.utrNumber && <span>UTR: <b className="text-amber-400">{ev.meta.utrNumber}</b></span>}
                    {ev.meta?.adminNote && <span>Note: {ev.meta.adminNote}</span>}
                    {tel?.deviceLabel && <span>Phone: <b className="text-sky-400">{tel.deviceLabel}</b></span>}
                    {tel?.locationLabel && (
                      <span>
                        Loc: <b className="text-emerald-400">{tel.locationLabel}</b>
                        {tel.mapUrl && (
                          <a href={tel.mapUrl} target="_blank" rel="noreferrer" className="ml-1 underline text-sky-400 font-bold">Map</a>
                        )}
                      </span>
                    )}
                    {tel?.clientIP && <span>IP: <b>{tel.clientIP}</b></span>}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
