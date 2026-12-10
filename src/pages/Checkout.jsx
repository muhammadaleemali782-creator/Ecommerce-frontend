import { useState, useEffect, useMemo } from "react"
import { useStore } from "../context/StoreContext"
import { useAuth } from "../context/AuthContext"
import { saveFormDraft, getFormDraft, clearFormDraft, hasFormDraft } from "../utils/formDraftManager"
import DraftBanner from "../components/DraftBanner"
import TermsSecurityBox from "../components/TermsSecurityBox"

/* ── Role config ── */
const RC = {
  admin:       { bg:"#f5f3ff", border:"#7c3aed", dot:"#7c3aed", icon:"👑", label:"Admin" },
  distributor: { bg:"#f0fdf4", border:"#16a34a", dot:"#16a34a", icon:"🏢", label:"Distributor" },
  super_ds:    { bg:"#fef3c7", border:"#d97706", dot:"#d97706", icon:"⭐", label:"Super DS" },
  seller:      { bg:"#eff6ff", border:"#3b82f6", dot:"#3b82f6", icon:"🛒", label:"DS (Seller)" },
  user:        { bg:"#f8fafc", border:"#94a3b8", dot:"#94a3b8", icon:"👤", label:"User" },
}
const getRC = (role) => RC[role] || RC.user
const ROLE_SORT = { distributor:0, super_ds:1, seller:2, user:3, admin:4 }

/* ── Level Badge ── */
function LevelBadge({ level }) {
  const cfgs = [null,
    { bg:"#fef9c3", color:"#92400e", label:"L1" },
    { bg:"#dcfce7", color:"#166534", label:"L2" },
    { bg:"#dbeafe", color:"#1e40af", label:"L3" },
    { bg:"#fce7f3", color:"#9d174d", label:"L4" },
  ]
  const c = cfgs[level] || { bg:"#f1f5f9", color:"#475569", label:`L${level}` }
  return <span style={{ fontSize:9, fontWeight:700, padding:"1px 5px", borderRadius:99, background:c.bg, color:c.color, border:`1px solid ${c.color}22` }}>{c.label}</span>
}

/* ── Network picker ── */
function NetworkPicker({ downline, selected, onSelect, callerRole }) {
  const [filter, setFilter] = useState("all")
  const [search, setSearch] = useState("")

  // Distributor ke liye: sirf seller + user dikhao, distributor grey (disabled)
  const isDistributorCaller = callerRole === "distributor"

  const selectableDownline = useMemo(
    () => downline.filter(d => !["digital_marketing", "vendor", "admin", "semi_admin"].includes(d.role)),
    [downline]
  )

  const tabs = useMemo(() => {
    // Distributor caller ke liye tabs mein distributor mat dikhao
    const roles = [...new Set(selectableDownline.map(d => d.role))]
      .filter(r => isDistributorCaller ? r !== "distributor" : true)
      .sort((a,b) => (ROLE_SORT[a]??9)-(ROLE_SORT[b]??9))
    return [{ key:"all", label:"Sabhi", count: selectableDownline.filter(d => isDistributorCaller ? d.role !== "distributor" : true).length },
      ...roles.map(r => ({ key:r, label: getRC(r).label+"s", count: selectableDownline.filter(d=>d.role===r).length }))
    ]
  }, [selectableDownline, isDistributorCaller])

  const shown = useMemo(() => {
    const q = search.toLowerCase()
    return selectableDownline
      .filter(d => (filter==="all" || d.role===filter) && (!q || d.name.toLowerCase().includes(q)))
      .sort((a,b) => (ROLE_SORT[a.role]??9)-(ROLE_SORT[b.role]??9) || a.level-b.level)
  }, [selectableDownline, filter, search])

  if (downline.length === 0) {
    return <div style={{ padding:"16px", textAlign:"center", color:"#94a3b8", fontSize:13 }}>Aapke neeche koi user nahi hai</div>
  }

  return (
    <div>
      {/* Search */}
      <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px", background:"#f8fafc", borderRadius:8, border:"1px solid #e2e8f0", marginBottom:10 }}>
        <span style={{ color:"#94a3b8" }}>🔍</span>
        <input
          value={search} onChange={e=>setSearch(e.target.value)}
          placeholder="Search by name..."
          style={{ flex:1, border:"none", outline:"none", background:"transparent", fontSize:13, color:"#334155" }}
        />
        {search && <button onClick={()=>setSearch("")} style={{ border:"none", background:"none", cursor:"pointer", color:"#94a3b8", fontSize:12 }}>✕</button>}
      </div>

      {/* Filter tabs */}
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginBottom:10 }}>
        {tabs.map(tab => {
          const isA = filter===tab.key
          const dot = tab.key==="all" ? "#64748b" : getRC(tab.key).dot
          return (
            <button key={tab.key} onClick={()=>setFilter(tab.key)}
              style={{ display:"flex", alignItems:"center", gap:5, padding:"4px 12px", borderRadius:99, fontSize:12, fontWeight: isA?700:500, cursor:"pointer",
                border:`1.5px solid ${isA ? dot : "#e2e8f0"}`,
                background: isA ? `${dot}12` : "#fff", color: isA ? dot : "#64748b",
                boxShadow: isA ? `0 0 0 2px ${dot}22` : "none" }}
            >
              {tab.key!=="all" && <span style={{ width:7, height:7, borderRadius:"50%", background: isA?dot:"#94a3b8", display:"inline-block" }} />}
              {tab.label}
              <span style={{ fontSize:10, fontWeight:700, padding:"0 5px", borderRadius:99, background: isA?`${dot}20`:"#f1f5f9", color: isA?dot:"#94a3b8" }}>{tab.count}</span>
            </button>
          )
        })}
      </div>

      {/* List */}
      <div style={{ maxHeight:260, overflowY:"auto", display:"flex", flexDirection:"column", gap:4 }}>
        {/* "Khud ke liye" — distributor ke liye nahi dikhao */}
        {!isDistributorCaller && (
          <div onClick={()=>onSelect(null)}
            style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px", borderRadius:9, cursor:"pointer",
              border:`1.5px solid ${!selected ? "#3b82f6" : "#e2e8f0"}`,
              background: !selected ? "#eff6ff" : "#fff" }}
          >
            <span style={{ fontSize:16 }}>🧑‍💼</span>
            <span style={{ fontSize:13, fontWeight:600, color: !selected?"#1d4ed8":"#334155", flex:1 }}>Khud ke liye (apni ID se)</span>
            {!selected && <span style={{ fontSize:10, color:"#3b82f6", fontWeight:700 }}>✓ Selected</span>}
          </div>
        )}

        {shown.map(d => {
          const c = getRC(d.role)
          const isSel = selected?._id === d._id
          // Distributor caller ke liye — dusre distributors grey + disabled
          const isDisabled = isDistributorCaller && d.role === "distributor"

          return (
            <div key={d._id}
              onClick={() => !isDisabled && onSelect(d)}
              title={isDisabled ? "Distributor ke liye order nahi laga sakte" : ""}
              style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 12px", borderRadius:9,
                cursor: isDisabled ? "not-allowed" : "pointer", transition:"all 0.12s",
                border:`1.5px solid ${isDisabled ? "#e2e8f0" : isSel ? c.border : "#e2e8f0"}`,
                background: isDisabled ? "#f8fafc" : isSel ? c.bg : "#fff",
                opacity: isDisabled ? 0.45 : 1,
                paddingLeft: 12 + (d.level-1)*14 }}
            >
              {d.level > 1 && <span style={{ color:"#e2e8f0", fontSize:12 }}>└</span>}
              <span style={{ fontSize:13, filter: isDisabled ? "grayscale(1)" : "none" }}>{c.icon}</span>
              <span style={{ fontSize:13, fontWeight:600, color: isDisabled ? "#94a3b8" : isSel ? c.text : "#334155", flex:1 }}>{d.name}</span>
              <LevelBadge level={d.level} />
              {isDisabled ? (
                <span style={{ fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:99, background:"#f1f5f9", color:"#94a3b8", border:"1px solid #e2e8f0" }}>🚫 N/A</span>
              ) : (
                <span style={{ fontSize:10, fontWeight:700, padding:"2px 8px", borderRadius:99, background:`${c.dot}15`, color:c.dot, border:`1px solid ${c.dot}30` }}>{c.label}</span>
              )}
              {isSel && !isDisabled && <span style={{ fontSize:11, color:c.dot, fontWeight:700 }}>✓</span>}
            </div>
          )
        })}

        {shown.length === 0 && (
          <div style={{ textAlign:"center", padding:"16px", color:"#94a3b8", fontSize:12 }}>Koi nahi mila</div>
        )}
      </div>
    </div>
  )
}

/* ── Main Checkout ── */
export default function Checkout({ setPage }) {
  const { cart, clearCart, products = [] } = useStore()
  const { user } = useAuth() || {}

  const DRAFT_KEY = "checkout"
  const draft = getFormDraft(DRAFT_KEY, {})
  const [name,    setName]    = useState(draft.name || "")
  const [phone,   setPhone]   = useState(draft.phone || "")
  const [address, setAddress] = useState(draft.address || "")
  const [itemDiscounts, setItemDiscounts] = useState({})
  const [loading, setLoading] = useState(false)
  const [termsTelemetry, setTermsTelemetry] = useState(null)
  const [hasRestoredDraft, setHasRestoredDraft] = useState(() => hasFormDraft(DRAFT_KEY))

  useEffect(() => {
    if (name || phone || address) {
      saveFormDraft(DRAFT_KEY, { name, phone, address })
    }
  }, [name, phone, address])

  useEffect(() => {
    const flush = () => {
      if (name || phone || address) {
        saveFormDraft(DRAFT_KEY, { name, phone, address })
      }
    }
    window.addEventListener("pagehide", flush)
    window.addEventListener("beforeunload", flush)
    return () => {
      window.removeEventListener("pagehide", flush)
      window.removeEventListener("beforeunload", flush)
    }
  }, [name, phone, address])

  const handleClearDraft = () => {
    clearFormDraft(DRAFT_KEY)
    setName("")
    setPhone("")
    setAddress("")
    setHasRestoredDraft(false)
  }

  // ✅ Distributor, Super DS AND DS (seller) can place on behalf
  // Distributor: MUST select someone (seller/user only), cannot order for self or other distributors
  // DS / Super DS: can order for self OR on behalf of someone, AND can give customer discount (deducted from DRP)
  const isDistributor = user?.role === "distributor"
  const canPlaceOnBehalf = ["seller", "super_ds", "distributor"].includes(user?.role)
  const canGiveDiscount = user?.role === "seller" || user?.role === "super_ds"
  const [showPicker,    setShowPicker]    = useState(false)
  const [onBehalfOf,    setOnBehalfOf]    = useState(null) // selected user object
  const [downline,      setDownline]      = useState([])
  const [downlineLoading, setDownlineLoading] = useState(false)

  const prodMap = useMemo(() => new Map(products.map(p => [String(p._id || p.id), p])), [products])

  const cartSummary = useMemo(() => {
    let subtotal = 0
    let discountTotal = 0
    let drpGrossTotal = 0

    const enriched = cart.map((item) => {
      const pid = String(item.productId || item._id || item.id || "")
      const liveProd = prodMap.get(pid) || item
      const qty = Math.max(1, Number(item.qty || 1))
      const unitPrice = Number(liveProd.price ?? item.price ?? 0)
      const lineSub = Math.round(unitPrice * qty * 100) / 100

      let unitDrp = Number(liveProd.effectiveDrpRupees ?? 0)
      if (!unitDrp && liveProd.drpValue != null) {
        unitDrp = liveProd.drpType === "fixed"
          ? Number(liveProd.drpValue)
          : Math.round(((unitPrice * Number(liveProd.drpValue)) / 100) * 100) / 100
      }
      const lineMaxDrp = Math.max(0, Math.round(unitDrp * qty * 100) / 100)
      const rawDisc = canGiveDiscount ? Math.max(0, Number(itemDiscounts[pid] || 0)) : 0
      const lineDisc = Math.round(Math.min(rawDisc, lineMaxDrp, lineSub) * 100) / 100
      const lineDrpNet = Math.max(0, Math.round((lineMaxDrp - lineDisc) * 100) / 100)

      subtotal += lineSub
      discountTotal += lineDisc
      drpGrossTotal += lineMaxDrp

      return {
        ...item,
        _pid: pid,
        unitPrice,
        qty,
        lineSub,
        lineMaxDrp,
        lineDisc,
        lineDrpNet,
      }
    })

    subtotal = Math.round(subtotal * 100) / 100
    discountTotal = Math.round(discountTotal * 100) / 100
    drpGrossTotal = Math.round(drpGrossTotal * 100) / 100
    const drpNetTotal = Math.max(0, Math.round((drpGrossTotal - discountTotal) * 100) / 100)
    const total = Math.max(0, Math.round((subtotal - discountTotal) * 100) / 100)

    return { enriched, subtotal, discountTotal, drpGrossTotal, drpNetTotal, total }
  }, [cart, prodMap, itemDiscounts, canGiveDiscount])

  const { enriched: cartLines, subtotal, discountTotal, drpGrossTotal, drpNetTotal, total } = cartSummary

  /* Load downline when picker opens */
  useEffect(() => {
    if (!showPicker || !canPlaceOnBehalf || downline.length > 0) return
    const load = async () => {
      try {
        setDownlineLoading(true)
        const token = localStorage.getItem("token")
        const res = await fetch(`${import.meta.env.VITE_API_URL}/users/my-downline`, {
          headers: { Authorization: `Bearer ${token}` }
        })
        const data = await res.json()
        setDownline(Array.isArray(data.downline) ? data.downline : [])
      } catch (err) {
        console.error("Downline load error:", err)
      } finally {
        setDownlineLoading(false)
      }
    }
    load()
  }, [showPicker, canPlaceOnBehalf])

  const placeOrder = async () => {
    if (!name || !phone || !address) { alert("Sab fields fill karo"); return }
    if (!cart || cart.length === 0) { alert("Cart empty hai"); return }
    if (!termsTelemetry?.termsAccepted) {
      alert("Terms & Conditions accept karna zaroori hai (phone model & location verification ke liye).")
      return
    }

    setLoading(true)
    try {
      const token = localStorage.getItem("token")
      const backendItems = cartLines.map(i => ({
        productId:      i._pid,
        productName:    i.productName || i.title,
        price:          Number(i.unitPrice),
        qty:            Number(i.qty),
        sellerDiscount: Number(i.lineDisc || 0),
        total:          Number(i.lineSub - i.lineDisc)
      }))

      const payload = {
        customerName: name,
        phone,
        address,
        items: backendItems,
        subtotal,
        discountTotal,
        total,
        termsAccepted: true,
        securityTelemetry: termsTelemetry,
        ...(onBehalfOf ? { onBehalfOfId: onBehalfOf._id } : {})
      }

      const res = await fetch(`${import.meta.env.VITE_API_URL}/orders`, {
        method: "POST",
        headers: { "Content-Type":"application/json", Authorization:`Bearer ${token}` },
        body: JSON.stringify(payload)
      })

      const data = await res.json()
      if (!res.ok) { alert(data.message || data.msg || "Order failed"); return }

      clearFormDraft(DRAFT_KEY)
      setHasRestoredDraft(false)
      setTermsTelemetry(null)
      clearCart()
      const role = user?.role
      if (role === "seller" || role === "super_ds") setPage("seller-orders")
      else if (role === "distributor") setPage("distributor-orders")
      else if (role === "admin")   setPage("admin-orders")
      else                         setPage("seller-orders")
    } catch (err) {
      alert("Order place karne mein error: " + err.message)
    } finally {
      setLoading(false)
    }
  }

  if (user?.role === "vendor" || user?.role === "digital_marketing") {
    const isDM = user?.role === "digital_marketing"
    return (
      <div style={{ maxWidth:520, margin:"0 auto", background:"#fff", borderRadius:16, padding:32, textAlign:"center", boxShadow:"0 4px 24px rgba(0,0,0,0.08)" }}>
        <h2 style={{ fontSize:18, fontWeight:800, color:"#b45309", marginBottom:8 }}>
          {isDM ? "Digital Marketing Checkout Restricted" : "Vendor Checkout Restricted"}
        </h2>
        <p style={{ fontSize:13, color:"#475569", marginBottom:16 }}>
          {isDM
            ? "Digital Marketing accounts cannot place customer or self orders. Use DM Router to assign users."
            : "Vendor accounts cannot place customer/self orders. Please manage your incoming product orders inside Vendor Panel."}
        </p>
        <button
          onClick={() => setPage && setPage(isDM ? "dm-router" : "vendor-panel")}
          style={{ background:"#0f766e", color:"#fff", border:"none", borderRadius:10, padding:"10px 20px", fontWeight:700, fontSize:13, cursor:"pointer" }}
        >
          {isDM ? "Open DM Router" : "Open Vendor Panel"}
        </button>
      </div>
    )
  }

  return (
    <div style={{ maxWidth:520, margin:"0 auto", fontFamily:"system-ui,sans-serif" }}>
      <div style={{ background:"#fff", borderRadius:14, boxShadow:"0 4px 24px rgba(0,0,0,0.08)", overflow:"hidden" }}>

        {/* Header */}
        <div style={{ padding:"16px 20px", background:"linear-gradient(135deg,#f8fafc,#f0f4ff)", borderBottom:"1px solid #e8eef4" }}>
          <h2 style={{ fontSize:18, fontWeight:800, color:"#1e293b", margin:0 }}>🛒 Checkout</h2>
          <p style={{ fontSize:12, color:"#94a3b8", margin:"4px 0 0" }}>{cart.length} item{cart.length!==1?"s":""} · ₹{total.toLocaleString()}</p>
        </div>

        <div style={{ padding:"20px" }}>

          {/* ⭐ ON BEHALF OF SECTION */}
          {canPlaceOnBehalf && (
            <div style={{ marginBottom:20 }}>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:8 }}>
                <div>
                  <div style={{ fontSize:13, fontWeight:700, color:"#1e293b" }}>👥 Kiske liye order hai?</div>
                  <div style={{ fontSize:11, color:"#94a3b8", marginTop:2 }}>Apne network ke kisi member ke liye bhi order laga sakte ho</div>
                </div>
                <button onClick={()=>setShowPicker(p=>!p)}
                  style={{ fontSize:12, padding:"6px 14px", borderRadius:8, border:"1.5px solid #3b82f6", background: showPicker?"#3b82f6":"#eff6ff", color: showPicker?"#fff":"#1d4ed8", fontWeight:700, cursor:"pointer" }}>
                  {showPicker ? "✕ Band karo" : "🔍 Select karo"}
                </button>
              </div>

              {/* Selected person badge OR self badge */}
              {onBehalfOf ? (
                <div style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 14px", borderRadius:10, background: getRC(onBehalfOf.role).bg, border:`2px solid ${getRC(onBehalfOf.role).border}` }}>
                  <span style={{ fontSize:18 }}>{getRC(onBehalfOf.role).icon}</span>
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:13, fontWeight:700 }}>{onBehalfOf.name}</div>
                    <div style={{ fontSize:11, color:"#64748b" }}>Yeh order <strong>{onBehalfOf.name}</strong> ki ID se lagega</div>
                  </div>
                  <span style={{ fontSize:11, fontWeight:700, padding:"2px 8px", borderRadius:99, background:`${getRC(onBehalfOf.role).dot}20`, color:getRC(onBehalfOf.role).dot }}>{getRC(onBehalfOf.role).label}</span>
                  <button onClick={()=>setOnBehalfOf(null)} style={{ border:"none", background:"none", cursor:"pointer", color:"#94a3b8", fontSize:14, fontWeight:700 }}>✕</button>
                </div>
              ) : isDistributor ? (
                /* Distributor ke liye — koi select nahi kiya to warning */
                <div style={{ display:"flex", alignItems:"center", gap:8, padding:"10px 14px", borderRadius:10, background:"#fff7ed", border:"1.5px solid #fed7aa" }}>
                  <span style={{ fontSize:16 }}>⚠️</span>
                  <span style={{ fontSize:12, color:"#c2410c", fontWeight:600 }}>Pehle kisi seller ya user ko select karo — phir order laga sakte ho</span>
                </div>
              ) : (
                <div style={{ display:"flex", alignItems:"center", gap:8, padding:"8px 14px", borderRadius:10, background:"#f8fafc", border:"1.5px solid #e2e8f0" }}>
                  <span>🧑‍💼</span>
                  <span style={{ fontSize:12, color:"#64748b" }}>Khud ke liye order (apni ID se)</span>
                </div>
              )}

              {/* Picker */}
              {showPicker && (
                <div style={{ marginTop:10, padding:"14px", background:"#f8fafc", borderRadius:12, border:"1px solid #e2e8f0" }}>
                  {downlineLoading ? (
                    <div style={{ textAlign:"center", padding:"20px", color:"#94a3b8", fontSize:13 }}>⏳ Loading network...</div>
                  ) : (
                    <NetworkPicker
                      downline={downline}
                      selected={onBehalfOf}
                      callerRole={user?.role}
                      onSelect={(u) => { setOnBehalfOf(u); setShowPicker(false) }}
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {/* Customer Details */}
          <div style={{ marginBottom:20 }}>
            {hasRestoredDraft && (
              <DraftBanner
                onClear={handleClearDraft}
                message="Restored your customer & shipping details from previous session."
              />
            )}
            <div style={{ fontSize:13, fontWeight:700, color:"#1e293b", marginBottom:10 }}>📋 Customer Details</div>
            {[
              { val:name,    set:setName,    ph:"Full Name *",        type:"text" },
              { val:phone,   set:setPhone,   ph:"Phone Number *",     type:"tel" },
            ].map((f,i) => (
              <input key={i} type={f.type} value={f.val} onChange={e=>f.set(e.target.value)} placeholder={f.ph}
                style={{ display:"block", width:"100%", padding:"10px 14px", borderRadius:9, border:"1.5px solid #e2e8f0", background:"#f8fafc", fontSize:13, color:"#334155", marginBottom:8, boxSizing:"border-box", outline:"none" }}
                onFocus={e=>e.target.style.borderColor="#3b82f6"}
                onBlur={e=>e.target.style.borderColor="#e2e8f0"}
              />
            ))}
            <textarea value={address} onChange={e=>setAddress(e.target.value)} placeholder="Full Address *" rows={3}
              style={{ display:"block", width:"100%", padding:"10px 14px", borderRadius:9, border:"1.5px solid #e2e8f0", background:"#f8fafc", fontSize:13, color:"#334155", resize:"vertical", boxSizing:"border-box", outline:"none", fontFamily:"inherit" }}
              onFocus={e=>e.target.style.borderColor="#3b82f6"}
              onBlur={e=>e.target.style.borderColor="#e2e8f0"}
            />
          </div>

          {/* Order Summary & DS/Super DS Customer Discount */}
          <div style={{ background:"#f8fafc", borderRadius:10, padding:"14px", marginBottom:20, border:"1px solid #e8eef4" }}>
            <div style={{ fontSize:12, fontWeight:700, color:"#475569", marginBottom:8 }}>📦 Order Summary</div>
            {cartLines.map((item,i) => (
              <div key={item._pid || i} style={{ marginBottom: canGiveDiscount && item.lineMaxDrp > 0 ? 10 : 4, paddingBottom: canGiveDiscount && item.lineMaxDrp > 0 ? 8 : 0, borderBottom: canGiveDiscount && item.lineMaxDrp > 0 ? "1px dashed #cbd5e1" : "none" }}>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#64748b" }}>
                  <span>{item.productName||item.title} × {item.qty}</span>
                  <span style={{ fontWeight:600, color:"#334155" }}>
                    {item.lineDisc > 0 ? (
                      <>
                        <span style={{ textDecoration:"line-through", color:"#94a3b8", marginRight:6 }}>₹{item.lineSub.toLocaleString()}</span>
                        <span style={{ color:"#16a34a", fontWeight:700 }}>₹{(item.lineSub - item.lineDisc).toLocaleString()}</span>
                      </>
                    ) : (
                      <>₹{item.lineSub.toLocaleString()}</>
                    )}
                  </span>
                </div>
                {canGiveDiscount && item.lineMaxDrp > 0 && (
                  <div style={{ marginTop:6, display:"flex", flexWrap:"wrap", alignItems:"center", justifyContent:"space-between", gap:8, background:"#ecfdf5", padding:"6px 10px", borderRadius:8, border:"1px solid #a7f3d0", fontSize:11 }}>
                    <span style={{ color:"#065f46", fontWeight:600 }}>
                      💵 DRP: <strong>₹{item.lineMaxDrp}</strong> → Net: <strong>₹{item.lineDrpNet}</strong>
                    </span>
                    <label style={{ display:"flex", alignItems:"center", gap:6, color:"#047857", fontWeight:700 }}>
                      <span>Discount (₹):</span>
                      <input
                        type="number"
                        min="0"
                        max={Math.min(item.lineMaxDrp, item.lineSub)}
                        step="1"
                        value={itemDiscounts[item._pid] ?? ""}
                        onChange={(e) => {
                          const raw = e.target.value
                          if (raw === "") {
                            setItemDiscounts(prev => { const next = { ...prev }; delete next[item._pid]; return next })
                            return
                          }
                          const maxAllowed = Math.min(item.lineMaxDrp, item.lineSub)
                          const clamped = Math.max(0, Math.min(maxAllowed, Number(raw) || 0))
                          setItemDiscounts(prev => ({ ...prev, [item._pid]: clamped }))
                        }}
                        placeholder="0"
                        style={{ width:72, padding:"3px 6px", borderRadius:6, border:"1px solid #10b981", background:"#fff", color:"#0f172a", fontWeight:700, fontSize:12, textAlign:"right" }}
                      />
                    </label>
                  </div>
                )}
              </div>
            ))}

            {discountTotal > 0 && (
              <>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#64748b", marginTop:6 }}>
                  <span>Subtotal</span>
                  <span>₹{subtotal.toLocaleString()}</span>
                </div>
                <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:"#16a34a", fontWeight:700, marginTop:3 }}>
                  <span>🏷️ Customer Discount (from DRP)</span>
                  <span>−₹{discountTotal.toLocaleString()}</span>
                </div>
              </>
            )}

            <div style={{ borderTop:"1px solid #e2e8f0", marginTop:8, paddingTop:8, display:"flex", justifyContent:"space-between" }}>
              <span style={{ fontWeight:700, color:"#1e293b" }}>Total Payable</span>
              <span style={{ fontWeight:800, fontSize:16, color:"#16a34a" }}>₹{total.toLocaleString()}</span>
            </div>

            {canGiveDiscount && drpGrossTotal > 0 && (
              <div style={{ marginTop:8, padding:"7px 10px", background:"#f0fdf4", borderRadius:8, border:"1px solid #86efac", fontSize:11, color:"#166534", fontWeight:700, display:"flex", justifyContent:"space-between" }}>
                <span>💵 Your DRP ({drpGrossTotal} − {discountTotal} disc)</span>
                <span>Net: ₹{drpNetTotal.toLocaleString()}</span>
              </div>
            )}

            {/* Attribution notice */}
            {onBehalfOf && (
              <div style={{ marginTop:10, padding:"8px 12px", background:"#fffbeb", borderRadius:8, border:"1px solid #fcd34d", fontSize:11, color:"#92400e" }}>
                ⚠️ Yeh order <strong>{user?.name || "aap"}</strong> ({user?.role}) ne <strong>{onBehalfOf.name}</strong> ({onBehalfOf.role}) ki taraf se lagaya hai
              </div>
            )}
          </div>

          <div style={{ marginBottom: 14 }}>
            <TermsSecurityBox
              value={termsTelemetry}
              onChange={setTermsTelemetry}
              contextLabel="Store Order"
            />
          </div>

          {/* Place Order Button */}
          {/* Distributor ke liye: onBehalfOf select karna zaroori hai */}
          {isDistributor && !onBehalfOf ? (
            <button disabled
              style={{ width:"100%", padding:"14px", borderRadius:10, border:"none",
                background:"#e2e8f0", color:"#94a3b8", fontSize:15, fontWeight:800, cursor:"not-allowed" }}>
              🔒 Pehle kisi ko select karo
            </button>
          ) : (
            <button onClick={placeOrder} disabled={loading}
              style={{ width:"100%", padding:"14px", borderRadius:10, border:"none",
                background: loading ? "#94a3b8" : "linear-gradient(135deg,#16a34a,#15803d)",
                color:"#fff", fontSize:15, fontWeight:800,
                cursor: loading ? "not-allowed" : "pointer",
                boxShadow:"0 4px 12px #16a34a40", transition:"all 0.15s" }}>
              {loading ? "⏳ Order place ho raha hai..." : `✅ Place Order — ₹${total.toLocaleString()}`}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}
