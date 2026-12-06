import { useState, useEffect, useCallback } from "react"
import { useTheme } from "../context/ThemeContext"
import { useAuth } from "../context/AuthContext"
import InlineLoader from "../components/InlineLoader"

const API = import.meta.env.VITE_API_URL

export default function VendorPanel({ setPage }) {
  const { isDark } = useTheme()
  const { user, fetchFreshProfile } = useAuth()
  const token = localStorage.getItem("token")

  const [loading, setLoading] = useState(true)
  const [status, setStatus] = useState(null)
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [tab, setTab] = useState("products")
  const [msg, setMsg] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [accessNote, setAccessNote] = useState("")

  // Product Form
  const [editingId, setEditingId] = useState(null)
  const [title, setTitle] = useState("")
  const [vendorBasePrice, setVendorBasePrice] = useState("")
  const [mrp, setMrp] = useState("")
  const [category, setCategory] = useState("")
  const [description, setDescription] = useState("")
  const [imageFile, setImageFile] = useState(null)

  const loadAll = useCallback(async () => {
    try {
      setLoading(true)
      const sRes = await fetch(`${API}/api/vendor/status`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      const sData = await sRes.json()
      setStatus(sData)

      if (sData?.isVendor || user?.role === "admin") {
        const [pRes, salesRes] = await Promise.all([
          fetch(`${API}/api/vendor/my-products`, { headers: { Authorization: `Bearer ${token}` } }),
          fetch(`${API}/api/vendor/my-sales`, { headers: { Authorization: `Bearer ${token}` } }),
        ])
        if (pRes.ok) {
          const pData = await pRes.json()
          setProducts(pData.products || [])
        }
        if (salesRes.ok) {
          const slData = await salesRes.json()
          setSales(slData.sales || [])
        }
      }
    } catch (e) {
      console.error("Vendor load error:", e)
    } finally {
      setLoading(false)
    }
  }, [token, user?.role])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const resetForm = () => {
    setEditingId(null)
    setTitle("")
    setVendorBasePrice("")
    setMrp("")
    setCategory("")
    setDescription("")
    setImageFile(null)
  }

  const handleRequestAccess = async (e) => {
    e.preventDefault()
    setSubmitting(true)
    setMsg(null)
    try {
      const res = await fetch(`${API}/api/vendor/request-access`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ note: accessNote }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Request failed")
      setMsg({ type: "success", text: data.message })
      await loadAll()
    } catch (err) {
      setMsg({ type: "error", text: err.message })
    } finally {
      setSubmitting(false)
    }
  }

  const handleProductSubmit = async (e) => {
    e.preventDefault()
    if (!title.trim() || !vendorBasePrice || Number(vendorBasePrice) <= 0) {
      setMsg({ type: "error", text: "Product name aur valid Vendor Base Price (₹) darj karein." })
      return
    }
    setSubmitting(true)
    setMsg(null)
    try {
      const fd = new FormData()
      fd.append("title", title.trim())
      fd.append("vendorBasePrice", Number(vendorBasePrice))
      if (mrp) fd.append("mrp", Number(mrp))
      fd.append("category", category.trim())
      fd.append("description", description.trim())
      if (imageFile) fd.append("image", imageFile)

      const url = editingId ? `${API}/api/vendor/products/${editingId}` : `${API}/api/vendor/products`
      const method = editingId ? "PUT" : "POST"

      const res = await fetch(url, {
        method,
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Failed to submit product")

      setMsg({ type: "success", text: data.message || "Submitted!" })
      resetForm()
      await loadAll()
      if (fetchFreshProfile) fetchFreshProfile()
    } catch (err) {
      setMsg({ type: "error", text: err.message })
    } finally {
      setSubmitting(false)
    }
  }

  const startEdit = (p) => {
    setEditingId(p._id)
    setTitle(p.title || "")
    setVendorBasePrice(String(p.vendorBasePrice ?? p.price ?? ""))
    setMrp(p.mrp ? String(p.mrp) : "")
    setCategory(p.category || "")
    setDescription(p.description || "")
    setImageFile(null)
    setTab("add")
    window.scrollTo({ top: 0, behavior: "smooth" })
  }

  const handleDelete = async (id) => {
    if (!window.confirm("Kya aap is vendor product ko hatana chahte hain?")) return
    try {
      const res = await fetch(`${API}/api/vendor/products/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      })
      if (res.ok) {
        await loadAll()
      }
    } catch (e) {
      console.error(e)
    }
  }

  if (loading) return <InlineLoader label="Loading Vendor Panel..." minHeight={300} />

  const cardBg = isDark ? "bg-[#111713] border-white/[0.08]" : "bg-white border-stone-200"
  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-xs outline-none transition-colors ${
    isDark
      ? "bg-white/[0.04] border-white/10 text-white focus:border-emerald-400"
      : "bg-stone-50 border-stone-200 text-stone-900 focus:border-emerald-600"
  }`

  // Case 1: Vendor access not yet granted
  if (!status?.isVendor && user?.role !== "admin") {
    return (
      <div className={`max-w-2xl mx-auto p-4 sm:p-6 space-y-5 ${isDark ? "text-stone-100" : "text-stone-900"}`}>
        <div className={`p-6 sm:p-8 rounded-3xl border shadow-xl space-y-4 ${cardBg}`}>
          <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-[11px] font-black uppercase ${
            isDark ? "bg-amber-500/15 text-amber-400" : "bg-amber-100 text-amber-800"
          }`}>
            🛍️ Educa-Veda Vendor Partner Program
          </div>
          <h1 className="text-2xl font-black tracking-tight">Apne Products Website Par Bechein</h1>
          <p className={`text-xs leading-relaxed ${isDark ? "text-stone-400" : "text-stone-600"}`}>
            Meesho-style vendor flow: aap apna product aur apna <strong>Vendor Base Price (₹)</strong> submit karte hain.
            Admin review karke store par selling price aur margin set karke live kar deta hai. Har confirmed bikri par aapko aapka fixed Base Price seedha aapke <strong>Vendor Wallet (₹)</strong> me milta hai!
          </p>

          {msg && (
            <div className={`p-3 rounded-xl text-xs font-bold border ${
              msg.type === "error"
                ? (isDark ? "bg-red-500/10 text-red-400 border-red-500/30" : "bg-red-50 text-red-700 border-red-200")
                : (isDark ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-emerald-50 text-emerald-800 border-emerald-200")
            }`}>
              {msg.text}
            </div>
          )}

          {status?.vendorFeatureEnabled === false ? (
            <div className={`p-4 rounded-2xl border text-xs font-bold ${
              isDark ? "bg-red-500/10 border-red-500/25 text-red-400" : "bg-red-50 border-red-200 text-red-700"
            }`}>
              🚫 Vendor portal abhi Admin ne temporary pause kiya hua hai.
            </div>
          ) : status?.pendingRequest ? (
            <div className={`p-4 rounded-2xl border text-xs font-bold ${
              isDark ? "bg-amber-500/15 border-amber-500/30 text-amber-400" : "bg-amber-50 border-amber-300 text-amber-800"
            }`}>
              ⏳ Aapki Vendor Panel Access request Admin ke paas pending hai. Approve hote hi panel unlock ho jayega!
            </div>
          ) : (
            <form onSubmit={handleRequestAccess} className="space-y-3 pt-2">
              <textarea
                rows={3}
                value={accessNote}
                onChange={(e) => setAccessNote(e.target.value)}
                placeholder="Aap kis category ya products bechna chahte hain? (Optional note for Admin)"
                className={inputCls}
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-2xl text-xs font-black bg-gradient-to-r from-amber-500 to-yellow-500 text-black shadow-lg hover:brightness-105 cursor-pointer disabled:opacity-60"
              >
                {submitting ? "Submitting Request..." : "🛍️ Request Vendor Panel Access"}
              </button>
            </form>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className={`max-w-5xl mx-auto p-3 sm:p-6 space-y-6 ${isDark ? "text-stone-100" : "text-stone-900"}`}>
      {/* Hero + Wallet Summary */}
      <div className="p-6 rounded-3xl bg-gradient-to-r from-emerald-600 via-teal-600 to-emerald-500 text-white shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/20 text-[10px] font-black uppercase tracking-wider">
            🛍️ Approved Vendor Panel · {user?.name}
          </div>
          <h1 className="text-2xl sm:text-3xl font-black">Vendor Dashboard & Products</h1>
          <p className="text-xs text-white/85 max-w-xl">
            Product submit karein → Admin markup & review karega → Website par live hone ke baad har confirmed bikri ka base price aapke Vendor Wallet me add hoga.
          </p>
        </div>

        <div className="bg-black/25 backdrop-blur-md rounded-2xl p-4 min-w-[210px] space-y-1.5 border border-white/15">
          <div className="text-[10px] font-mono uppercase text-white/75">Vendor Cash Wallet</div>
          <div className="text-2xl font-black font-mono">₹{(status?.vendorWallet || 0).toLocaleString("en-IN")}</div>
          <div className="text-[10px] text-white/80">
            Earned: ₹{(status?.totalVendorEarned || 0).toLocaleString("en-IN")} · Withdrawn: ₹{(status?.totalVendorWithdrawn || 0).toLocaleString("en-IN")}
          </div>
          {setPage && (
            <button
              type="button"
              onClick={() => setPage("withdrawal-request")}
              className="mt-1 w-full py-1.5 rounded-xl bg-amber-400 text-black text-[11px] font-black cursor-pointer hover:brightness-105"
            >
              💸 Withdraw Cash
            </button>
          )}
        </div>
      </div>

      {msg && (
        <div className={`px-4 py-3 rounded-2xl text-xs font-bold border ${
          msg.type === "error"
            ? (isDark ? "bg-red-500/10 text-red-400 border-red-500/30" : "bg-red-50 text-red-700 border-red-200")
            : (isDark ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/30" : "bg-emerald-50 text-emerald-800 border-emerald-200")
        }`}>
          {msg.text}
        </div>
      )}

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: "products", label: `📦 My Products (${products.length})` },
          { id: "add", label: editingId ? "✏️ Edit Product" : "➕ Add Product for Review" },
          { id: "sales", label: `💰 Vendor Sales (${sales.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-4 py-2 rounded-xl text-xs font-black cursor-pointer border transition-all ${
              tab === t.id
                ? "bg-emerald-500 text-black border-emerald-400"
                : isDark
                  ? "bg-white/[0.04] text-stone-300 border-white/10 hover:bg-white/[0.08]"
                  : "bg-white text-stone-700 border-stone-200 hover:bg-stone-50"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* TAB: ADD / EDIT */}
      {tab === "add" && (
        <form onSubmit={handleProductSubmit} className={`p-5 sm:p-6 rounded-3xl border space-y-4 ${cardBg}`}>
          <div className="flex items-center justify-between">
            <h2 className="text-base font-black">{editingId ? "✏️ Edit & Re-Submit Product" : "➕ Submit Product to Store Review"}</h2>
            {editingId && (
              <button type="button" onClick={resetForm} className={`text-xs font-bold cursor-pointer ${isDark ? "text-rose-400" : "text-rose-600"}`}>
                Cancel Edit
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-bold mb-1">Product Title *</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Organic Ashwagandha 60 Caps" className={inputCls} required />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Category</label>
              <input value={category} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Ayurved / Health / Books" className={inputCls} />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Your Base Price (₹ you want per sale) *</label>
              <input type="number" min="1" step="0.01" value={vendorBasePrice} onChange={(e) => setVendorBasePrice(e.target.value)} placeholder="e.g. 300" className={inputCls} required />
            </div>
            <div>
              <label className="block text-[11px] font-bold mb-1">Suggested MRP (₹, optional)</label>
              <input type="number" min="0" step="0.01" value={mrp} onChange={(e) => setMrp(e.target.value)} placeholder="e.g. 599" className={inputCls} />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1">Product Description</label>
            <textarea rows={3} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Full details, weight, ingredients..." className={inputCls} />
          </div>

          <div>
            <label className="block text-[11px] font-bold mb-1">Product Image</label>
            <input type="file" accept="image/*" onChange={(e) => setImageFile(e.target.files?.[0] || null)} className="text-xs" />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-2xl text-xs font-black bg-gradient-to-r from-emerald-500 to-teal-500 text-black shadow-lg cursor-pointer disabled:opacity-60"
          >
            {submitting ? "Submitting..." : editingId ? "💾 Save & Re-Submit for Review" : "📤 Submit for Admin Review"}
          </button>
        </form>
      )}

      {/* TAB: MY PRODUCTS */}
      {tab === "products" && (
        <div className="space-y-3">
          {products.length === 0 ? (
            <div className={`p-8 rounded-3xl border text-center text-xs ${cardBg} text-stone-400`}>
              Abhi tak aapne koi product submit nahi kiya. "Add Product for Review" par click karein!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {products.map((p) => {
                const badgeCls =
                  p.vendorStatus === "approved"
                    ? (isDark ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30" : "bg-emerald-100 text-emerald-800 border-emerald-300")
                    : p.vendorStatus === "rejected"
                      ? (isDark ? "bg-rose-500/15 text-rose-400 border-rose-500/30" : "bg-rose-100 text-rose-700 border-rose-300")
                      : (isDark ? "bg-amber-500/15 text-amber-400 border-amber-500/30" : "bg-amber-100 text-amber-800 border-amber-300")
                return (
                  <div key={p._id} className={`p-4 rounded-2xl border flex gap-3.5 ${cardBg}`}>
                    {p.image ? (
                      <img
                        src={p.image.startsWith("http") ? p.image : `${API}/uploads/${p.image}`}
                        alt={p.title}
                        className={`w-20 h-20 rounded-xl object-cover shrink-0 ${isDark ? "bg-black/20" : "bg-stone-100"}`}
                      />
                    ) : (
                      <div className={`w-20 h-20 rounded-xl flex items-center justify-center text-2xl shrink-0 ${isDark ? "bg-white/[0.06]" : "bg-stone-100"}`}>📦</div>
                    )}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-black truncate">{p.title}</h3>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border shrink-0 uppercase ${badgeCls}`}>
                          {p.vendorStatus === "approved" ? "Live" : p.vendorStatus === "rejected" ? "Rejected" : "Pending Review"}
                        </span>
                      </div>
                      <div className="text-xs font-mono">
                        Your Base: <strong className={isDark ? "text-emerald-400" : "text-emerald-700"}>₹{p.vendorBasePrice ?? p.price}</strong>
                        {p.vendorStatus === "approved" && (
                          <span className={`ml-2 ${isDark ? "text-sky-400" : "text-sky-700"}`}>· Store Price: <strong>₹{p.price}</strong></span>
                        )}
                      </div>
                      {p.vendorNote && (
                        <div className={`text-[11px] ${isDark ? "text-amber-400" : "text-amber-700"}`}>📝 Admin Note: {p.vendorNote}</div>
                      )}
                      <div className="flex gap-2 pt-1">
                        <button type="button" onClick={() => startEdit(p)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${isDark ? "bg-sky-500/15 text-sky-400" : "bg-sky-100 text-sky-700"}`}>
                          Edit
                        </button>
                        <button type="button" onClick={() => handleDelete(p._id)} className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${isDark ? "bg-rose-500/15 text-rose-400" : "bg-rose-100 text-rose-700"}`}>
                          Remove
                        </button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB: SALES */}
      {tab === "sales" && (
        <div className={`p-5 rounded-3xl border space-y-3 ${cardBg}`}>
          <h2 className="text-sm font-black">💰 Confirmed Vendor Sales & Payout Log</h2>
          {sales.length === 0 ? (
            <p className={`text-xs py-6 text-center ${isDark ? "text-stone-400" : "text-stone-500"}`}>Abhi tak aapke vendor products par koi confirmed sale nahi hui.</p>
          ) : (
            <div className={`divide-y ${isDark ? "divide-white/[0.06]" : "divide-stone-200"}`}>
              {sales.map((s) => (
                <div key={s._id} className="py-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-bold">Order #{String(s.orderId?._id || s.orderId).slice(-6)}</div>
                    <div className={`text-[10px] font-mono ${isDark ? "text-stone-400" : "text-stone-500"}`}>
                      {new Date(s.createdAt).toLocaleString("en-IN")}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-black ${isDark ? "text-emerald-400" : "text-emerald-700"}`}>+ ₹{(s.rupeeValue || 0).toLocaleString("en-IN")}</div>
                    <div className={`text-[10px] ${isDark ? "text-stone-400" : "text-stone-500"}`}>Credited to Vendor Wallet</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
