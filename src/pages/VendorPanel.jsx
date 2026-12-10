import { useEffect, useState } from "react"
import { useAuth } from "../context/AuthContext"
import { useTheme } from "../context/ThemeContext"
import VendorDocsModal from "../components/VendorDocsModal"

const resolveImg = (img) => {
  if (!img || typeof img !== "string") return "/natgeo_jadibooti.jpg"
  const trimmed = img.trim()
  if (!trimmed) return "/natgeo_jadibooti.jpg"
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.startsWith("data:")) return trimmed
  if (trimmed.startsWith("/") && !trimmed.startsWith("/uploads/")) return trimmed
  const base = (import.meta.env.VITE_API_URL || "").replace(/\/+$/, "")
  return `${base}/uploads/${trimmed.replace(/^\/+/, "").replace(/^uploads\//, "")}`
}

export default function VendorPanel({ setPage }) {
  const { user } = useAuth()
  const { isDark } = useTheme()
  const [loading, setLoading] = useState(true)
  const [statusInfo, setStatusInfo] = useState(null)
  const [profile, setProfile] = useState(null)
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [orders, setOrders] = useState([])
  const [tab, setTab] = useState("dashboard")
  const [orderSubTab, setOrderSubTab] = useState("pending")

  const [reqNote, setReqNote] = useState("")
  const [reqBusy, setReqBusy] = useState(false)

  const [title, setTitle] = useState("")
  const [basePrice, setBasePrice] = useState("")
  const [category, setCategory] = useState("")
  const [description, setDescription] = useState("")
  const [imageFile, setImageFile] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  const [pfForm, setPfForm] = useState({
    fullName: "",
    phone: "",
    address: "",
    businessName: "",
    gstNumber: "",
    panNumber: "",
    aadharNumber: "",
    accountHolder: "",
    accountNumber: "",
    ifsc: "",
    bankName: "",
    upiId: "",
  })
  const [pfSaving, setPfSaving] = useState(false)
  const [docModalType, setDocModalType] = useState(null)

  const [orderActionModal, setOrderActionModal] = useState(null)
  const [orderNote, setOrderNote] = useState("")
  const [orderBusy, setOrderBusy] = useState(false)

  const [msg, setMsg] = useState({ type: "", text: "" })

  const loadAll = async () => {
    try {
      setLoading(true)
      const token = localStorage.getItem("token")
      const headers = { Authorization: `Bearer ${token}` }

      const stRes = await fetch(`${import.meta.env.VITE_API_URL}/api/vendor/status`, { headers })
      const stData = await stRes.json()
      setStatusInfo(stData)

      if (stData?.isVendor || user?.role === "vendor" || user?.role === "admin") {
        const [pRes, sRes, pfRes, oRes] = await Promise.all([
          fetch(`${import.meta.env.VITE_API_URL}/api/vendor/my-products`, { headers }),
          fetch(`${import.meta.env.VITE_API_URL}/api/vendor/my-sales`, { headers }),
          fetch(`${import.meta.env.VITE_API_URL}/api/vendor/profile`, { headers }),
          fetch(`${import.meta.env.VITE_API_URL}/api/vendor/orders`, { headers }),
        ])
        const [pData, sData, pfData, oData] = await Promise.all([
          pRes.json(), sRes.json(), pfRes.json(), oRes.json()
        ])
        setProducts(pData?.products || [])
        setSales(sData?.sales || [])
        setOrders(oData?.orders || [])
        if (pfData?.profile) {
          const pf = pfData.profile
          setProfile(pf)
          setPfForm({
            fullName: pf.fullName || "",
            phone: pf.phone || "",
            address: pf.address || "",
            businessName: pf.vendorBusinessDetails?.businessName || "",
            gstNumber: pf.vendorBusinessDetails?.gstNumber || "",
            panNumber: pf.vendorBusinessDetails?.panNumber || "",
            aadharNumber: pf.vendorBusinessDetails?.aadharNumber || "",
            accountHolder: pf.vendorPaymentDetails?.accountHolder || "",
            accountNumber: pf.vendorPaymentDetails?.accountNumber || "",
            ifsc: pf.vendorPaymentDetails?.ifsc || "",
            bankName: pf.vendorPaymentDetails?.bankName || "",
            upiId: pf.vendorPaymentDetails?.upiId || "",
          })
        }
      }
    } catch (e) {
      console.error("Vendor panel load error:", e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadAll()
  }, [])

  const requestVendorAccess = async () => {
    try {
      setReqBusy(true)
      setMsg({ type: "", text: "" })
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/vendor/request-access`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ note: reqNote }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Request failed")
      setMsg({ type: "success", text: data.message })
      await loadAll()
    } catch (e) {
      setMsg({ type: "error", text: e.message })
    } finally {
      setReqBusy(false)
    }
  }

  const handleSaveProfile = async (e) => {
    if (e) e.preventDefault()
    try {
      setPfSaving(true)
      setMsg({ type: "", text: "" })
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/vendor/profile`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          fullName: pfForm.fullName,
          phone: pfForm.phone,
          address: pfForm.address,
          vendorBusinessDetails: {
            businessName: pfForm.businessName,
            gstNumber: pfForm.gstNumber,
            panNumber: pfForm.panNumber,
            aadharNumber: pfForm.aadharNumber,
          },
          vendorPaymentDetails: {
            accountHolder: pfForm.accountHolder,
            accountNumber: pfForm.accountNumber,
            ifsc: pfForm.ifsc,
            bankName: pfForm.bankName,
            upiId: pfForm.upiId,
          },
        }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Profile save failed")
      setProfile(data.profile)
      setMsg({ type: "success", text: data.message || "Vendor profile & payment details saved!" })
    } catch (e) {
      setMsg({ type: "error", text: e.message })
    } finally {
      setPfSaving(false)
    }
  }

  const handleAcceptMou = async () => {
    const token = localStorage.getItem("token")
    const res = await fetch(`${import.meta.env.VITE_API_URL}/api/vendor/profile`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ acceptMou: true }),
    })
    const data = await res.json()
    if (!res.ok) {
      alert(data.message || "MOU acceptance failed")
      return
    }
    setProfile(data.profile)
    alert("MOU / Vendor Agreement digitally signed & recorded!")
  }

  const handleSubmitProduct = async (e) => {
    e.preventDefault()
    if (!title.trim() || !basePrice || Number(basePrice) <= 0) {
      return setMsg({ type: "error", text: "Product name aur valid wanted Base Price (\u20B9) zaroori hai." })
    }
    try {
      setSubmitting(true)
      setMsg({ type: "", text: "" })
      const token = localStorage.getItem("token")
      const fd = new FormData()
      fd.append("title", title.trim())
      fd.append("vendorBasePrice", String(Number(basePrice)))
      fd.append("category", category.trim())
      fd.append("description", description.trim())
      if (imageFile) fd.append("image", imageFile)

      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/vendor/products`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
        body: fd,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Submit failed")
      setMsg({ type: "success", text: data.message })
      setTitle("")
      setBasePrice("")
      setCategory("")
      setDescription("")
      setImageFile(null)
      await loadAll()
    } catch (e) {
      setMsg({ type: "error", text: e.message })
    } finally {
      setSubmitting(false)
    }
  }

  const handleDeleteProduct = async (id) => {
    if (!window.confirm("Kya aap yeh vendor product remove karna chahte hain?")) return
    try {
      const token = localStorage.getItem("token")
      const res = await fetch(`${import.meta.env.VITE_API_URL}/api/vendor/products/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || "Remove failed")
      await loadAll()
    } catch (e) {
      alert(e.message)
    }
  }

  const handleOrderDecision = async () => {
    if (!orderActionModal?.order) return
    const { order, action } = orderActionModal
    try {
      setOrderBusy(true)
      const token = localStorage.getItem("token")
      const endpoint = action === "approve"
        ? `/orders/vendor-approve/${order._id}`
        : `/orders/reject/${order._id}`
      const res = await fetch(`${import.meta.env.VITE_API_URL}${endpoint}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({ note: orderNote }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.msg || data.message || "Action failed")
      setOrderActionModal(null)
      setOrderNote("")
      setMsg({ type: "success", text: data.message || (action === "approve" ? "Vendor approval complete! Ab Admin Final Approval ke baad My Wallet credit hoga." : "Order rejected.") })
      await loadAll()
    } catch (e) {
      alert(e.message)
    } finally {
      setOrderBusy(false)
    }
  }

  const fmt = (n) => Number(n || 0).toLocaleString("en-IN")
  const card = `rounded-3xl border p-5 sm:p-6 transition-all ${
    isDark ? "bg-[#111713] border-white/[0.08] text-white" : "bg-white border-stone-200 text-stone-900 shadow-sm"
  }`
  const inputCls = `w-full px-3.5 py-2.5 rounded-xl border text-xs font-medium focus:outline-none ${
    isDark ? "bg-black/40 border-white/10 text-white focus:border-amber-400" : "bg-stone-50 border-stone-300 text-stone-900 focus:border-teal-600"
  }`

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto p-6 text-center text-xs font-mono opacity-70 animate-pulse">
        Loading Vendor Panel...
      </div>
    )
  }

  const canUseVendor = statusInfo?.isVendor || user?.role === "vendor" || user?.role === "admin"

  if (!canUseVendor) {
    return (
      <div className="max-w-2xl mx-auto space-y-4">
        <div className={card}>
          <div className="text-xs font-mono font-black uppercase text-amber-500 mb-1">VENDOR PARTNER PROGRAM</div>
          <h1 className="text-xl sm:text-2xl font-black">Become an EDUCA VEDA Vendor</h1>
          <p className={`text-xs mt-1 leading-relaxed ${isDark ? "text-stone-400" : "text-stone-600"}`}>
            Vendor access enable hone ke baad aap apne products &amp; wanted base price submit kar sakte hain. Admin verify karke apna selling price set karke website par live karega, aur Admin Final Approval par aapka base price seedha My Wallet me credit hoga!
          </p>

          {msg.text && (
            <div className={`mt-4 p-3 rounded-xl border text-xs font-bold ${
              msg.type === "success"
                ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                : "bg-rose-500/15 border-rose-500/30 text-rose-400"
            }`}>
              {msg.text}
            </div>
          )}

          {!statusInfo?.vendorFeatureEnabled ? (
            <div className="mt-4 p-4 rounded-2xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-400 font-bold">
              Vendor requests abhi Admin ne temporarily disable ki hui hain.
            </div>
          ) : statusInfo?.pendingRequest ? (
            <div className="mt-4 p-4 rounded-2xl bg-sky-500/15 border border-sky-500/30 text-xs text-sky-400 font-bold">
              Aapki Vendor Access request Admin ke paas pending hai. Approval aate hi Vendor Panel active ho jayega!
            </div>
          ) : (
            <div className="mt-5 space-y-3">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider mb-1">
                  Kaunse products sell karna chahte hain? (Optional note)
                </label>
                <textarea
                  value={reqNote}
                  onChange={e => setReqNote(e.target.value)}
                  rows={3}
                  placeholder="e.g. Organic Shilajit, Herbal Tea, Ayurvedic Oil..."
                  className={inputCls}
                />
              </div>
              <button
                onClick={requestVendorAccess}
                disabled={reqBusy}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-stone-950 font-black text-xs uppercase tracking-wider cursor-pointer hover:brightness-110 disabled:opacity-50"
              >
                {reqBusy ? "Submitting Request..." : "Request Vendor Panel Access"}
              </button>
            </div>
          )}
        </div>
      </div>
    )
  }

  const canVendorAct = (o) => {
    if (["confirmed", "rejected", "vendor_approved"].includes(o.status) || o.vendorApproved) return false
    if (o.hasDistributor && !o.distributorApproved && o.status === "pending") return false
    return true
  }
  const waitingDistOrders = orders.filter(o => o.status === "pending" && o.hasDistributor && !o.distributorApproved)
  const actionRequiredOrders = orders.filter(canVendorAct)
  const pastOrders = orders.filter(o => ["vendor_approved", "confirmed", "rejected"].includes(o.status) || o.vendorApproved)
  const shownOrders = orderSubTab === "pending"
    ? [...actionRequiredOrders, ...waitingDistOrders]
    : pastOrders

  const liveProductsCount = products.filter(p => p.vendorStatus === "approved" && p.isActive !== false).length
  const pendingProductsCount = products.filter(p => p.vendorStatus === "pending_review").length

  return (
    <div className="max-w-6xl mx-auto space-y-5">
      <div className={card}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-[10px] font-mono font-black uppercase tracking-widest text-teal-400">
              AUTHORIZED VENDOR PANEL ({profile?.name || user?.name})
            </div>
            <h1 className="text-xl sm:text-2xl font-black mt-0.5">
              {profile?.vendorBusinessDetails?.businessName || profile?.fullName || user?.fullName || user?.name}
            </h1>
            <p className={`text-xs mt-1 ${isDark ? "text-stone-400" : "text-stone-600"}`}>
              Submit products with your Base Price (EducaVeda Admin sets store selling price) &amp; process incoming orders.
              {user?.role === "vendor" && " Ordering from Store is disabled for Vendor accounts."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setDocModalType("welcome")}
              className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] font-black cursor-pointer hover:bg-amber-500/25"
            >
              Welcome Letter / Cert / MOU
            </button>
            <button
              type="button"
              onClick={() => setPage && setPage("withdrawal-request")}
              className="px-4 py-2 rounded-xl bg-emerald-500 text-stone-950 font-black text-xs cursor-pointer hover:brightness-110"
            >
              Withdraw (&#8377;{fmt(statusInfo?.vendorWallet)})
            </button>
          </div>
        </div>

        <div className="flex items-center gap-2 mt-5 pt-4 border-t border-white/10 overflow-x-auto no-scrollbar">
          {[
            { key: "dashboard", label: "Dashboard" },
            { key: "profile", label: "Profile & Legal Docs" },
            { key: "products", label: `Product Listing (${products.length})` },
            { key: "orders", label: `Orders (${actionRequiredOrders.length} Action / ${orders.length} Total)` },
            { key: "wallet", label: `My Wallet (\u20B9${fmt(statusInfo?.vendorWallet)})` },
          ].map(t => (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`px-3.5 py-2 rounded-xl text-xs font-black whitespace-nowrap cursor-pointer transition-all ${
                tab === t.key
                  ? "bg-teal-500 text-stone-950 shadow"
                  : isDark ? "bg-white/[0.06] text-stone-300 hover:bg-white/10" : "bg-stone-100 text-stone-700 hover:bg-stone-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {msg.text && (
        <div className={`p-3.5 rounded-2xl border text-xs font-bold ${
          msg.type === "success"
            ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
            : "bg-rose-500/15 border-rose-500/30 text-rose-400"
        }`}>
          {msg.text}
        </div>
      )}

      {/* TAB 1: DASHBOARD */}
      {tab === "dashboard" && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className={card}>
              <div className="text-[10px] font-mono uppercase text-emerald-400 font-bold">My Wallet Balance</div>
              <div className="text-2xl font-black mt-1">&#8377;{fmt(statusInfo?.vendorWallet)}</div>
              <div className="text-[10.5px] text-stone-400 mt-0.5">Available for Bank/UPI payout</div>
            </div>
            <div className={card}>
              <div className="text-[10px] font-mono uppercase text-sky-400 font-bold">Pending Orders to Approve</div>
              <div className="text-2xl font-black mt-1">{actionRequiredOrders.length}</div>
              <div className="text-[10.5px] text-stone-400 mt-0.5">{waitingDistOrders.length} awaiting Dist. first</div>
            </div>
            <div className={card}>
              <div className="text-[10px] font-mono uppercase text-amber-400 font-bold">Live Store Products</div>
              <div className="text-2xl font-black mt-1">{liveProductsCount}</div>
              <div className="text-[10.5px] text-stone-400 mt-0.5">{pendingProductsCount} awaiting Admin rate</div>
            </div>
            <div className={card}>
              <div className="text-[10px] font-mono uppercase text-purple-400 font-bold">Lifetime Earned</div>
              <div className="text-2xl font-black mt-1">&#8377;{fmt(statusInfo?.totalVendorEarned)}</div>
              <div className="text-[10.5px] text-stone-400 mt-0.5">Credited on Admin Final Sale</div>
            </div>
          </div>

          <div className={`p-5 rounded-3xl border space-y-2 text-xs ${
            isDark ? "bg-teal-500/10 border-teal-500/25 text-teal-200" : "bg-teal-50 border-teal-200 text-teal-900"
          }`}>
            <div className="font-black uppercase tracking-wider text-teal-400">Vendor Operating Rules (Educa-Veda Policy)</div>
            <ul className="list-disc pl-5 space-y-1">
              <li><strong>No Store Ordering:</strong> Vendor can ONLY submit products and verify/approve incoming orders for their products.</li>
              <li><strong>Base Price vs Store Rate:</strong> Aap sirf product details aur apna wanted Base Price dalenge; Store selling price aur PPC/DRP EducaVeda Admin/Semi-Admin verify karke set karega.</li>
              <li><strong>4-Stage Final Approval Flow:</strong> User Order Placed -&gt; Distributor Approval -&gt; Your Vendor Approval -&gt; Admin Final Approval.</li>
              <li><strong>Instant Wallet Credit:</strong> Final sale Admin approval hote hi aapka agreed Base Price seedha My Wallet me credit ho jayega.</li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB 2: PROFILE & OFFICIAL DOCUMENTS */}
      {tab === "profile" && (
        <div className="space-y-5">
          <div className={card}>
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-black">Official Onboarding &amp; Legal Documents</h2>
                <p className="text-xs text-stone-400">View, Print, or Download your official EDUCA-VEDA documents anytime.</p>
              </div>
              {profile?.vendorBusinessDetails?.mouAcceptedAt ? (
                <span className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 text-[11px] font-black">
                  MOU Signed ({new Date(profile.vendorBusinessDetails.mouAcceptedAt).toLocaleDateString("en-IN")})
                </span>
              ) : (
                <span className="px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] font-black">
                  MOU Signature Pending
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <button
                type="button"
                onClick={() => setDocModalType("welcome")}
                className={`p-4 rounded-2xl border text-left cursor-pointer transition-all hover:scale-[1.01] ${
                  isDark ? "bg-black/35 border-amber-500/25 hover:border-amber-400" : "bg-amber-50 border-amber-200 hover:border-amber-400"
                }`}
              >
                <div className="text-xs font-black text-amber-400 uppercase">Welcome Letter</div>
                <div className="text-[11px] text-stone-400 mt-1">Official Vendor onboarding letter with ID &amp; payout policy.</div>
                <div className="text-[10px] font-bold text-emerald-400 mt-2">View / Print PDF -&gt;</div>
              </button>
              <button
                type="button"
                onClick={() => setDocModalType("certificate")}
                className={`p-4 rounded-2xl border text-left cursor-pointer transition-all hover:scale-[1.01] ${
                  isDark ? "bg-black/35 border-emerald-500/25 hover:border-emerald-400" : "bg-emerald-50 border-emerald-200 hover:border-emerald-400"
                }`}
              >
                <div className="text-xs font-black text-emerald-400 uppercase">Registration Certificate</div>
                <div className="text-[11px] text-stone-400 mt-1">Verified Supplier Registration Certificate ({profile?.name || user?.name}).</div>
                <div className="text-[10px] font-bold text-emerald-400 mt-2">View / Print PDF -&gt;</div>
              </button>
              <button
                type="button"
                onClick={() => setDocModalType("mou")}
                className={`p-4 rounded-2xl border text-left cursor-pointer transition-all hover:scale-[1.01] ${
                  isDark ? "bg-black/35 border-sky-500/25 hover:border-sky-400" : "bg-sky-50 border-sky-200 hover:border-sky-400"
                }`}
              >
                <div className="text-xs font-black text-sky-400 uppercase">MOU / Agreement</div>
                <div className="text-[11px] text-stone-400 mt-1">Supply governance, pricing rights &amp; settlement agreement.</div>
                <div className="text-[10px] font-bold text-emerald-400 mt-2">View / Sign / Download PDF -&gt;</div>
              </button>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className={card + " space-y-5"}>
            <div>
              <h2 className="text-base font-black">Vendor Details &amp; Business KYC</h2>
              <p className="text-xs text-stone-400">Appears on your Registration Certificate, MOU &amp; admin records.</p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Authorized Person Full Name</label>
                <input value={pfForm.fullName} onChange={e => setPfForm({ ...pfForm, fullName: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className="block font-bold mb-1">Business / Firm Name</label>
                <input value={pfForm.businessName} onChange={e => setPfForm({ ...pfForm, businessName: e.target.value })} placeholder="e.g. Herbals India Enterprises" className={inputCls} />
              </div>
              <div>
                <label className="block font-bold mb-1">Registered Phone</label>
                <input value={pfForm.phone} onChange={e => setPfForm({ ...pfForm, phone: e.target.value })} className={inputCls} />
              </div>
              <div>
                <label className="block font-bold mb-1">GST Number (Optional)</label>
                <input value={pfForm.gstNumber} onChange={e => setPfForm({ ...pfForm, gstNumber: e.target.value })} placeholder="22AAAAA0000A1Z5" className={inputCls} />
              </div>
              <div>
                <label className="block font-bold mb-1">PAN Number</label>
                <input value={pfForm.panNumber} onChange={e => setPfForm({ ...pfForm, panNumber: e.target.value })} placeholder="ABCDE1234F" className={inputCls} />
              </div>
              <div>
                <label className="block font-bold mb-1">Aadhar Number</label>
                <input value={pfForm.aadharNumber} onChange={e => setPfForm({ ...pfForm, aadharNumber: e.target.value })} placeholder="12-digit Aadhar" className={inputCls} />
              </div>
              <div className="md:col-span-2">
                <label className="block font-bold mb-1">Registered Warehouse / Dispatch Address</label>
                <input value={pfForm.address} onChange={e => setPfForm({ ...pfForm, address: e.target.value })} className={inputCls} />
              </div>
            </div>

            <div className="pt-4 border-t border-white/10">
              <h3 className="text-sm font-black mb-1 text-emerald-400">Bank &amp; UPI Payment Details (For Settlement)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs mt-3">
                <div>
                  <label className="block font-bold mb-1">Account Holder Name</label>
                  <input value={pfForm.accountHolder} onChange={e => setPfForm({ ...pfForm, accountHolder: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block font-bold mb-1">Bank Name</label>
                  <input value={pfForm.bankName} onChange={e => setPfForm({ ...pfForm, bankName: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block font-bold mb-1">Bank Account Number</label>
                  <input value={pfForm.accountNumber} onChange={e => setPfForm({ ...pfForm, accountNumber: e.target.value })} className={inputCls} />
                </div>
                <div>
                  <label className="block font-bold mb-1">IFSC Code</label>
                  <input value={pfForm.ifsc} onChange={e => setPfForm({ ...pfForm, ifsc: e.target.value })} className={inputCls} />
                </div>
                <div className="md:col-span-2">
                  <label className="block font-bold mb-1">UPI ID (Optional / Quick Settlement)</label>
                  <input value={pfForm.upiId} onChange={e => setPfForm({ ...pfForm, upiId: e.target.value })} placeholder="name@upi" className={inputCls} />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={pfSaving}
              className="px-6 py-3 rounded-xl bg-teal-500 text-stone-950 font-black text-xs uppercase tracking-wider cursor-pointer hover:brightness-110 disabled:opacity-50"
            >
              {pfSaving ? "Saving..." : "Save Profile & Payment Details"}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: PRODUCT LISTING (Vendor sets details + Base Price ONLY) */}
      {tab === "products" && (
        <div className="space-y-5">
          <form onSubmit={handleSubmitProduct} className={card + " space-y-4"}>
            <div>
              <h2 className="text-base font-black">Submit New Product Request to Educa-Veda</h2>
              <p className="text-xs text-stone-400">
                Yahan sirf apni product details aur apna wanted Base Price (&#8377;) dalein. Store rate &amp; customer MRP sirf Educa-Veda Admin/Semi-Admin verification ke baad decide aur set karega.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-bold mb-1">Product Name / Title *</label>
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Pure Himalayan Shilajit 20g" className={inputCls} />
              </div>
              <div>
                <label className="block font-bold mb-1">Your Wanted Base Price (&#8377;) *</label>
                <input type="number" min="1" value={basePrice} onChange={e => setBasePrice(e.target.value)} placeholder="e.g. 500" className={inputCls} />
              </div>
              <div>
                <label className="block font-bold mb-1">Category</label>
                <input value={category} onChange={e => setCategory(e.target.value)} placeholder="e.g. Energy & Immunity" className={inputCls} />
              </div>
              <div>
                <label className="block font-bold mb-1">Product Photo</label>
                <input type="file" accept="image/*" onChange={e => setImageFile(e.target.files?.[0] || null)} className={inputCls} />
              </div>
            </div>
            <div className="text-xs">
              <label className="block font-bold mb-1">Complete Product Details &amp; Ingredients</label>
              <textarea value={description} onChange={e => setDescription(e.target.value)} rows={3} placeholder="Ingredients, dosage, packaging weight, benefits..." className={inputCls} />
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-6 py-3 rounded-xl bg-amber-500 text-stone-950 font-black text-xs uppercase tracking-wider cursor-pointer hover:brightness-110 disabled:opacity-50"
            >
              {submitting ? "Submitting..." : "Submit Product For Educa-Veda Approval"}
            </button>
          </form>

          <div className={card + " space-y-4"}>
            <h2 className="text-base font-black">My Submitted Products ({products.length})</h2>
            {products.length === 0 ? (
              <div className="text-xs text-stone-400">Abhi tak koi product submit nahi kiya gaya hai.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {products.map(p => (
                  <div key={p._id} className={`p-4 rounded-2xl border flex gap-3 ${isDark ? "bg-black/30 border-white/10" : "bg-stone-50 border-stone-200"}`}>
                    <img src={resolveImg(p.image)} alt={p.title} className="w-20 h-20 rounded-xl object-cover shrink-0" />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-black text-sm truncate">{p.title}</div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase shrink-0 ${
                          p.vendorStatus === "approved"
                            ? "bg-emerald-500/20 text-emerald-400"
                            : p.vendorStatus === "rejected"
                              ? "bg-rose-500/20 text-rose-400"
                              : "bg-amber-500/20 text-amber-400"
                        }`}>
                          {p.vendorStatus === "pending_review" ? "Pending Verification" : p.vendorStatus}
                        </span>
                      </div>
                      <div className="text-xs font-mono">
                        Your Base Price: <strong className="text-emerald-400">&#8377;{fmt(p.vendorBasePrice ?? p.price)}</strong>
                        {p.vendorStatus === "approved" && p.price > (p.vendorBasePrice || 0) && (
                          <span className="text-stone-400"> | Approved Store Rate: <strong>&#8377;{fmt(p.price)}</strong></span>
                        )}
                      </div>
                      {p.vendorNote && (
                        <div className="text-[11px] text-amber-400 font-semibold">Educa-Veda Note: {p.vendorNote}</div>
                      )}
                      <div className="pt-1">
                        <button
                          onClick={() => handleDeleteProduct(p._id)}
                          className="text-[11px] font-bold text-rose-400 hover:underline cursor-pointer"
                        >
                          Remove Product
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS (PENDING / PAST - 4-STAGE APPROVAL) */}
      {tab === "orders" && (
        <div className={card + " space-y-4"}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-black">Incoming Product Orders (4-Stage Verification)</h2>
              <p className="text-xs text-stone-400">
                Flow: User Order Placed -&gt; Distributor Approval -&gt; Your Vendor Approval -&gt; Admin Final Approval (Payout triggers on Final Approval).
              </p>
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() => setOrderSubTab("pending")}
                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                  orderSubTab === "pending" ? "bg-amber-500 text-stone-950" : isDark ? "bg-white/10 text-stone-300" : "bg-stone-100 text-stone-700"
                }`}
              >
                Pending Orders ({actionRequiredOrders.length + waitingDistOrders.length})
              </button>
              <button
                type="button"
                onClick={() => setOrderSubTab("past")}
                className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${
                  orderSubTab === "past" ? "bg-emerald-500 text-stone-950" : isDark ? "bg-white/10 text-stone-300" : "bg-stone-100 text-stone-700"
                }`}
              >
                Past / Processed ({pastOrders.length})
              </button>
            </div>
          </div>

          {shownOrders.length === 0 ? (
            <div className="p-8 text-center text-xs text-stone-400 border border-dashed border-white/10 rounded-2xl">
              {orderSubTab === "pending" ? "Abhi koi pending vendor order nahi hai." : "Abhi koi processed/past vendor order nahi hai."}
            </div>
          ) : (
            <div className="space-y-3">
              {shownOrders.map(o => {
                const actionable = canVendorAct(o)
                const waitingDist = o.status === "pending" && o.hasDistributor && !o.distributorApproved
                return (
                  <div key={o._id} className={`p-4 rounded-2xl border space-y-3 ${isDark ? "bg-black/35 border-white/10" : "bg-stone-50 border-stone-200"}`}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-amber-400 text-xs">#{String(o._id).slice(-6)}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                            o.status === "confirmed" ? "bg-emerald-500/20 text-emerald-400"
                            : o.status === "vendor_approved" ? "bg-teal-500/20 text-teal-400"
                            : o.status === "dist_approved" ? "bg-sky-500/20 text-sky-400"
                            : o.status === "rejected" ? "bg-rose-500/20 text-rose-400"
                            : "bg-amber-500/20 text-amber-400"
                          }`}>
                            {o.status}
                          </span>
                        </div>
                        <div className="text-xs font-bold mt-1">
                          Customer: {o.customerName} {o.phone ? `(${o.phone})` : ""}
                        </div>
                        {o.address && <div className="text-[11px] text-stone-400">{o.address}</div>}
                      </div>
                      <div className="text-right font-mono">
                        <div className="text-[10px] text-stone-400">Your Base Payout</div>
                        <div className="text-base font-black text-emerald-400">&#8377;{fmt(o.vendorPayoutTotal)}</div>
                        <div className="text-[10px] text-stone-400">{new Date(o.createdAt).toLocaleDateString("en-IN")}</div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {(o.vendorItems || []).map((vi, idx) => (
                        <div key={idx} className={`p-2 rounded-xl border flex justify-between ${isDark ? "bg-black/30 border-white/10" : "bg-white border-stone-200"}`}>
                          <span className="font-bold">{vi.title} x {vi.qty}</span>
                          <span className="font-mono text-emerald-400">&#8377;{fmt(vi.payoutAmount)}</span>
                        </div>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10 text-[11px] font-mono">
                      <div>
                        Stage: {o.distributorApproved ? "[1 Dist OK]" : o.hasDistributor ? "[1 Dist Pending]" : "[Direct]"}
                        {" -> "}
                        {o.vendorApproved ? "[2 Vendor OK]" : "[2 Vendor Pending]"}
                        {" -> "}
                        {o.status === "confirmed" ? "[3 Admin Final OK]" : "[3 Admin Pending]"}
                      </div>

                      {actionable && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => { setOrderActionModal({ order: o, action: "reject" }); setOrderNote("") }}
                            className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 font-black cursor-pointer"
                          >
                            Reject
                          </button>
                          <button
                            type="button"
                            onClick={() => { setOrderActionModal({ order: o, action: "approve" }); setOrderNote("") }}
                            className="px-3.5 py-1.5 rounded-xl bg-teal-500 text-stone-950 font-black cursor-pointer"
                          >
                            Approve Vendor Stage
                          </button>
                        </div>
                      )}
                      {waitingDist && (
                        <span className="text-amber-400 font-bold">Waiting Distributor approval first</span>
                      )}
                      {o.status === "vendor_approved" && (
                        <span className="text-teal-400 font-bold">Approved by You - Awaiting Admin Final Sale Confirm</span>
                      )}
                      {o.status === "confirmed" && (
                        <span className="text-emerald-400 font-black">Settled to My Wallet</span>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: MY WALLET */}
      {tab === "wallet" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className={card}>
              <div className="text-[10px] font-mono uppercase text-emerald-400 font-bold">My Wallet Balance</div>
              <div className="text-2xl font-black mt-1">&#8377;{fmt(statusInfo?.vendorWallet)}</div>
              <button
                type="button"
                onClick={() => setPage && setPage("withdrawal-request")}
                className="mt-3 px-4 py-2 rounded-xl bg-emerald-500 text-stone-950 font-black text-xs cursor-pointer"
              >
                Request Withdrawal
              </button>
            </div>
            <div className={card}>
              <div className="text-[10px] font-mono uppercase text-amber-400 font-bold">Total Credited (Final Sales)</div>
              <div className="text-2xl font-black mt-1">&#8377;{fmt(statusInfo?.totalVendorEarned)}</div>
              <div className="text-[11px] text-stone-400 mt-1">Credited upon Admin Final Approval</div>
            </div>
            <div className={card}>
              <div className="text-[10px] font-mono uppercase text-sky-400 font-bold">Total Withdrawn</div>
              <div className="text-2xl font-black mt-1">&#8377;{fmt(statusInfo?.totalVendorWithdrawn)}</div>
              <div className="text-[11px] text-stone-400 mt-1">
                {profile?.vendorPaymentDetails?.bankName || profile?.vendorPaymentDetails?.upiId || "Configure Bank/UPI in Profile"}
              </div>
            </div>
          </div>

          <div className={card + " space-y-4"}>
            <h2 className="text-base font-black">My Wallet Payout Ledger ({sales.length})</h2>
            {sales.length === 0 ? (
              <div className="text-xs text-stone-400">Abhi tak aapke approved products par final order payout credit nahi hua hai.</div>
            ) : (
              <div className="space-y-2">
                {sales.map(s => (
                  <div key={s._id} className={`p-3 rounded-xl border flex flex-wrap justify-between gap-2 text-xs ${isDark ? "bg-black/30 border-white/10" : "bg-stone-50 border-stone-200"}`}>
                    <div>
                      <div className="font-bold">Order #{String(s.orderId?._id || s.orderId).slice(-6)}</div>
                      <div className="text-[11px] text-stone-400">{new Date(s.createdAt).toLocaleString("en-IN")}</div>
                    </div>
                    <div className="font-mono font-black text-emerald-400 text-sm">
                      +&#8377;{fmt(s.rupeeValue)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Vendor Order Approve / Reject Modal */}
      {orderActionModal && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className={`w-full max-w-md rounded-3xl border p-5 space-y-4 ${
            isDark ? "bg-[#111713] border-white/15 text-white" : "bg-white border-stone-200 text-stone-900"
          }`}>
            <h3 className="text-base font-black">
              {orderActionModal.action === "approve"
                ? `Approve Order #${String(orderActionModal.order._id).slice(-6)}`
                : `Reject Order #${String(orderActionModal.order._id).slice(-6)}`}
            </h3>
            <p className="text-xs text-stone-400">
              {orderActionModal.action === "approve"
                ? `Your base payout (\u20B9${fmt(orderActionModal.order.vendorPayoutTotal)}) will credit to My Wallet after Admin Final Approval.`
                : "Reject karne par yeh order cancel mark ho jayega."}
            </p>
            <textarea
              value={orderNote}
              onChange={e => setOrderNote(e.target.value)}
              rows={3}
              placeholder="Dispatch / quality / rejection note (optional)..."
              className={inputCls}
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOrderActionModal(null)}
                className="flex-1 py-2.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={orderBusy}
                onClick={handleOrderDecision}
                className={`flex-1 py-2.5 rounded-xl text-xs font-black cursor-pointer ${
                  orderActionModal.action === "approve" ? "bg-teal-500 text-stone-950" : "bg-rose-600 text-white"
                }`}
              >
                {orderBusy ? "Processing..." : orderActionModal.action === "approve" ? "Confirm Vendor Approve" : "Confirm Reject"}
              </button>
            </div>
          </div>
        </div>
      )}

      {docModalType && (
        <VendorDocsModal
          docType={docModalType}
          profile={profile || user}
          onClose={() => setDocModalType(null)}
          onAcceptMou={handleAcceptMou}
        />
      )}
    </div>
  )
}
