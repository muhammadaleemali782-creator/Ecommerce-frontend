import { useAuth } from "../context/AuthContext"
import { useTheme } from "../context/ThemeContext"
import { useEffect, useState } from "react"
import { useStore } from "../context/StoreContext"
import Store from "../pages/Store"
import EducaLogo from "../components/EducaLogo"
import InlineLoader from "../components/InlineLoader"
import { PageSkeleton } from "../components/Skeleton"
import CollapsibleTeamTree from "../components/CollapsibleTeamTree"
import RankProgressCard from "../components/RankProgressCard"
import { getRoleLabel } from "../utils/roleLabels"
import { LineChart, AreaChart, Area, BarChart, Bar, Line, XAxis, YAxis, Tooltip, Legend, ResponsiveContainer, CartesianGrid, ReferenceLine, Cell } from "recharts"

export default function SellerDashboard({ setPage }) {
  const { user } = useAuth()
  const { isDark } = useTheme() || {}
  const { products = [] } = useStore()
  const getCached = () => {
    try {
      const raw = sessionStorage.getItem("educa_seller_dash_cache")
      if (raw) return JSON.parse(raw)
    } catch {}
    return null
  }
  const cached = getCached()

  const [orders, setOrders]         = useState(() => cached?.orders || [])
  const [downline, setDownline]     = useState(() => cached?.downline || [])
  const [teamOrders, setTeamOrders] = useState(() => cached?.teamOrders || [])
  const [loading, setLoading]       = useState(() => !cached)
  const [tab, setTab]               = useState("overview")
  const [isMobile, setIsMobile]     = useState(window.innerWidth < 768)
  const [roleFilter, setRoleFilter] = useState("all")
  const [perfTab, setPerfTab]       = useState("my")  // "my" | "team"

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768)
    window.addEventListener("resize", check)
    return () => window.removeEventListener("resize", check)
  }, [])

  if (!user) return <div className="p-6 text-red-500">Please login again.</div>

  const tkn = () => localStorage.getItem("token")
  const hdr = () => ({ Authorization: `Bearer ${tkn()}` })

  useEffect(() => {
    let active = true

    // If cache is fresh (less than 25s old), don't hammer the network on repeated reloads
    const isFresh = cached?._ts && (Date.now() - cached._ts < 25000)
    if (isFresh && cached.orders?.length > 0) {
      setLoading(false)
      return
    }

    // Progressive background fetch
    const p1 = fetch(`${import.meta.env.VITE_API_URL}/orders/mine?limit=50`, { headers: hdr() })
      .then(r => r.ok ? r.json() : [])
      .then(data => {
        if (!active) return []
        const ords = Array.isArray(data) ? data : []
        setOrders(ords)
        setLoading(false)
        return ords
      }).catch(() => [])

    const p2 = fetch(`${import.meta.env.VITE_API_URL}/users/my-downline`, { headers: hdr() })
      .then(r => r.ok ? r.json() : { downline: [] })
      .then(data => {
        if (!active) return []
        const dl = data.downline || []
        setDownline(dl)
        setLoading(false)
        return dl
      }).catch(() => [])

    const p3 = fetch(`${import.meta.env.VITE_API_URL}/orders/team?limit=50`, { headers: hdr() })
      .then(r => r.ok ? r.json() : { orders: [] })
      .then(data => {
        if (!active) return []
        const to = data.orders || []
        setTeamOrders(to)
        setLoading(false)
        return to
      }).catch(() => [])

    Promise.all([p1, p2, p3]).then(([ords, dl, to]) => {
      if (!active) return
      setLoading(false)
      try {
        sessionStorage.setItem("educa_seller_dash_cache", JSON.stringify({
          orders: ords,
          downline: dl,
          teamOrders: to,
          _ts: Date.now()
        }))
      } catch (_) {}
    })

    return () => { active = false }
  }, [])

  if (loading && orders.length === 0 && downline.length === 0) {
    return <PageSkeleton />
  }

  const confirmed  = orders.filter(o => o.status === "confirmed")
  const totalSales = confirmed.reduce((s,o) => s + (o.total||0), 0)
  const pending    = orders.filter(o => o.status === "pending").length
  const rejected   = orders.filter(o => o.status === "rejected").length
  const sellers    = downline.filter(u => u.role === "seller")
  const users      = downline.filter(u => u.role === "user")
  const isUser     = user.role === "user"

  const chartData = (() => {
    const map = {}
    confirmed.forEach(o => {
      const d = new Date(o.createdAt).toLocaleDateString("en-IN",{day:"2-digit",month:"short"})
      if (!map[d]) map[d] = { sales:0, orders:0, items:0 }
      map[d].sales  += o.total || 0
      map[d].orders += 1
      map[d].items  += (o.items||[]).reduce((s,i)=>s+(i.qty||1),0)
    })
    const entries = Object.entries(map).slice(-7).map(([date,v])=>({date,...v}))
    // Pad to at least 3 points so chart looks good
    if (entries.length === 1) {
      return [
        {date:"", sales:0, orders:0, items:0},
        entries[0],
        {date:" ", sales:0, orders:0, items:0}
      ]
    }
    return entries
  })()

  // Team chart: use real teamOrders from backend
  const teamChartData = (() => {
    const map = {}
    teamOrders.forEach(o => {
      const d = new Date(o.createdAt).toLocaleDateString("en-IN",{day:"2-digit",month:"short"})
      if (!map[d]) map[d] = { sales:0, orders:0 }
      map[d].sales  += o.total || 0
      map[d].orders += 1
    })
    if (Object.keys(map).length === 0) {
      downline.forEach(u => {
        const d = new Date(u.createdAt || Date.now()).toLocaleDateString("en-IN",{day:"2-digit",month:"short"})
        if (!map[d]) map[d] = { members:0, orders:0, sales:0 }
        map[d].members += 1
      })
      return Object.entries(map).slice(-7).map(([date,v])=>({date,...v,isCount:true}))
    }
    const entries = Object.entries(map).slice(-7).map(([date,v])=>({date,...v}))
    // Pad to at least 3 points so chart looks good
    if (entries.length === 1) {
      return [
        {date:"", sales:0, orders:0, items:0},
        entries[0],
        {date:" ", sales:0, orders:0, items:0}
      ]
    }
    return entries
  })()

  const filteredDl = downline.filter(u => roleFilter==="all" || u.role===roleFilter)

  const statusColor = s =>
    s==="confirmed"?"#16a34a": s==="rejected"?"#dc2626":"#d97706"

  /* ============================================================
     MOBILE LAYOUT — bottom tab bar, full-screen cards
  ============================================================ */
  if (isMobile) {
    const mobileTabs = [
      {key:"overview",label:"Home",    icon:"🏠"},
      {key:"orders",  label:"Orders",  icon:"📋"},
      ...(!isUser?[{key:"team",label:"Team",icon:"👥"}]:[]),
      {key:"store",   label:"Store",   icon:"🛍️"},
    ]

    return (
      <div className={`min-h-screen pb-24 transition-colors duration-200 ${
        isDark ? "bg-[#090b0c] text-stone-200" : "bg-stone-50 text-stone-900"
      }`} style={{fontFamily:"system-ui,sans-serif"}}>

        {/* ── Top Header ── */}
        <div style={{
          background: isDark
            ? "linear-gradient(135deg, #0f172a 0%, #111417 100%)"
            : "linear-gradient(135deg,#2563eb,#4f46e5)",
          padding: "20px 16px 24px",
          borderRadius: "0 0 28px 28px",
          borderBottom: isDark ? "1px solid rgba(59,130,246,0.2)" : "none",
          boxShadow: isDark ? "0 8px 32px rgba(0,0,0,0.6)" : "0 4px 20px rgba(37,99,235,0.25)"
        }}>
          <div style={{display:"flex",alignItems:"center",gap:12,marginBottom:16}}>
            <div style={{
              width: 48,
              height: 48,
              borderRadius: 16,
              background: isDark ? "rgba(59,130,246,0.2)" : "rgba(255,255,255,0.2)",
              border: isDark ? "1px solid rgba(59,130,246,0.4)" : "1px solid rgba(255,255,255,0.3)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 20,
              fontWeight: 800,
              color: isDark ? "#60a5fa" : "#fff",
              flexShrink: 0
            }}>
              <EducaLogo size={34} />
            </div>
            <div style={{flex:1,minWidth:0}}>
              <div style={{color:isDark?"#93c5fd":"rgba(255,255,255,0.75)",fontSize:11,fontWeight:700,textTransform:"uppercase",letterSpacing:1}}>
                {getRoleLabel(user.role)} Dashboard
              </div>
              <div style={{color:"#fff",fontWeight:800,fontSize:17,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>
                {user.fullName || user.name}
              </div>
              {user.name && user.name !== user.fullName && (
                <div style={{color:isDark?"#94a3b8":"rgba(255,255,255,0.85)",fontSize:11,fontWeight:600,fontFamily:"monospace"}}>🆔 {user.name}</div>
              )}
              <div style={{marginTop:4,display:"inline-block",padding:"2px 8px",borderRadius:99,background:"rgba(255,255,255,0.18)",color:"#fff",fontSize:10,fontWeight:800,textTransform:"uppercase",letterSpacing:"0.04em"}}>
                {getRoleLabel(user.role)}
              </div>
            </div>
          </div>

          {/* Quick stat pills */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[
              {label:"Total Orders",value:orders.length,         icon:"🛒", color: isDark ? "#60a5fa" : "#fff"},
              {label:"Total Sales", value:`₹${totalSales.toLocaleString("en-IN")}`,icon:"💰", color: isDark ? "#4ade80" : "#fff"},
              {label:"Pending",     value:pending,               icon:"⏳", color: isDark ? "#fbbf24" : "#fff"},
              {label:"Confirmed",   value:confirmed.length,      icon:"✅", color: isDark ? "#34d399" : "#fff"},
            ].map(s=>(
              <div key={s.label} style={{
                background: isDark ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.15)",
                borderRadius: 14,
                padding: "10px 12px",
                display: "flex",
                alignItems: "center",
                gap: 8,
                border: isDark ? "1px solid rgba(255,255,255,0.08)" : "none"
              }}>
                <span style={{fontSize:20}}>{s.icon}</span>
                <div>
                  <div style={{color:s.color,fontWeight:800,fontSize:15,lineHeight:1}}>{s.value}</div>
                  <div style={{color:isDark?"#94a3b8":"rgba(255,255,255,0.7)",fontSize:10,marginTop:2}}>{s.label}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Content ── */}
        <div style={{padding:"16px 14px",display:"flex",flexDirection:"column",gap:12}}>

          {/* OVERVIEW */}
          {tab==="overview" && (
            <>
              <RankProgressCard setPage={setPage} compact />
              {/* Order Status */}
              <div style={{
                background: isDark ? "#111417" : "#fff",
                borderRadius: 18,
                padding: 16,
                border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0"}`,
                boxShadow: isDark ? "0 4px 20px rgba(0,0,0,0.4)" : "0 1px 8px #0001"
              }}>
                <div style={{fontWeight:700,fontSize:13,color:isDark?"#f1f5f9":"#1e293b",marginBottom:10}}>Order Summary</div>
                <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:8}}>
                  {[
                    {label:"Pending",  v:pending,          bg:"#fffbeb",c:"#d97706"},
                    {label:"Confirmed",v:confirmed.length, bg:"#f0fdf4",c:"#16a34a"},
                    {label:"Rejected", v:rejected,         bg:"#fef2f2",c:"#dc2626"},
                  ].map(s=>(
                    <div key={s.label} style={{background:s.bg,borderRadius:12,padding:"10px 8px",textAlign:"center"}}>
                      <div style={{fontWeight:700,fontSize:20,color:s.c}}>{s.v}</div>
                      <div style={{fontSize:10,color:s.c,opacity:0.8,fontWeight:600}}>{s.label}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Chart */}
              {chartData.length>0 && (
                <div style={{background:"#fff",borderRadius:18,padding:16,boxShadow:"0 1px 8px #0001"}}>
                  {/* Performance Tab Toggle */}
                  <div style={{display:"flex",gap:6,marginBottom:10}}>
                    {[["my","📈 My Performance"],["team","👥 My Team"]].map(([k,label])=>(
                      <button key={k} onClick={()=>setPerfTab(k)}
                        style={{flex:1,padding:"5px 0",borderRadius:8,border:"none",cursor:"pointer",fontSize:11,fontWeight:700,
                          background: perfTab===k ? "#2563eb" : "#f1f5f9",
                          color: perfTab===k ? "#fff" : "#64748b"
                        }}>{label}</button>
                    ))}
                  </div>
                  {perfTab==="my" ? (
                    <>
                      {/* Stats strip */}
                      <div style={{display:"flex",gap:6,marginBottom:10}}>
                        {[
                          {label:"Total Sales",value:`₹${confirmed.reduce((s,o)=>s+(o.total||0),0).toLocaleString("en-IN")}`,color:"#2563eb"},
                          {label:"Orders",value:confirmed.length,color:"#16a34a"},
                          {label:"Avg/Order",value:`₹${confirmed.length?Math.round(confirmed.reduce((s,o)=>s+(o.total||0),0)/confirmed.length):0}`,color:"#f59e0b"},
                        ].map(s=>(
                          <div key={s.label} style={{flex:1,background:"#f8fafc",borderRadius:8,padding:"6px 8px",textAlign:"center"}}>
                            <div style={{fontSize:13,fontWeight:800,color:s.color}}>{s.value}</div>
                            <div style={{fontSize:9,color:"#94a3b8",marginTop:1}}>{s.label}</div>
                          </div>
                        ))}
                      </div>
                      <ResponsiveContainer width="100%" height={160}>
                        <AreaChart data={chartData} margin={{top:5,right:5,left:-10,bottom:5}}>
                          <defs>
                            <linearGradient id="salesGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#2563eb" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                            </linearGradient>
                            <linearGradient id="ordersGrad" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#16a34a" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#16a34a" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0"/>
                          <XAxis dataKey="date" tick={{fontSize:9}} interval={0} angle={-15} textAnchor="end" height={30}/>
                          <YAxis yAxisId="sales" tick={{fontSize:9}} tickFormatter={v=>`₹${v}`} width={45}/>
                          <YAxis yAxisId="orders" orientation="right" tick={{fontSize:9}} width={20}/>
                          <Tooltip content={({active,payload,label})=>{
                            if(!active||!payload?.length) return null
                            return <div style={{background:"#fff",border:"1px solid #e2e8f0",borderRadius:8,padding:"8px 12px",fontSize:11,boxShadow:"0 4px 12px #0001"}}>
                              <div style={{fontWeight:700,marginBottom:4,color:"#1e293b"}}>{label}</div>
                              {payload.map(p=>(
                                <div key={p.dataKey} style={{color:p.color,fontWeight:600}}>
                                  {p.dataKey==="sales"?`💰 Sales: ₹${p.value}`:p.dataKey==="orders"?`📦 Orders: ${p.value}`:`📦 Items: ${p.value}`}
                                </div>
                              ))}
                            </div>
                          }}/>
                          <Legend wrapperStyle={{fontSize:10}}/>
                          <Area yAxisId="sales" type="monotone" dataKey="sales" stroke="#2563eb" strokeWidth={2.5} fill="url(#salesGrad)" dot={{fill:"#2563eb",r:3}} name="Sales (₹)"/>
                          <Area yAxisId="orders" type="monotone" dataKey="orders" stroke="#16a34a" strokeWidth={2} fill="url(#ordersGrad)" dot={{fill:"#16a34a",r:3}} name="Orders"/>
                        </AreaChart>
                      </ResponsiveContainer>
                    </>
                  ) : (
                    <>
                      <div style={{fontSize:11,color:"#94a3b8",marginBottom:6}}>
                        Aapki team ke {downline.length} members ki performance
                      </div>
                      {downline.length === 0 ? (
                        <div style={{textAlign:"center",padding:"30px 0",color:"#94a3b8",fontSize:12}}>
                          👥 Abhi team mein koi nahi hai
                        </div>
                      ) : (
                        <>
                          {/* Stats strip */}
                          <div style={{display:"flex",gap:6,marginBottom:10}}>
                            {[
                              {label:"Team Size",value:downline.length,color:"#7c3aed"},
                              {label:"Sellers",value:downline.filter(u=>u.role==="seller").length,color:"#2563eb"},
                              {label:"Users",value:downline.filter(u=>u.role==="user").length,color:"#16a34a"},
                            ].map(s=>(
                              <div key={s.label} style={{flex:1,background:"#f8fafc",borderRadius:8,padding:"6px 8px",textAlign:"center"}}>
                                <div style={{fontSize:13,fontWeight:800,color:s.color}}>{s.value}</div>
                                <div style={{fontSize:9,color:"#94a3b8",marginTop:1}}>{s.label}</div>
                              </div>
                            ))}
                          </div>
                          {/* Same AreaChart as desktop */}
                          {teamOrders.length === 0 ? (
                            <div style={{textAlign:"center",padding:"24px 0",color:"#94a3b8",fontSize:12}}>
                              📊 Team ne abhi koi order nahi kiya
                            </div>
                          ) : (
                            <ResponsiveContainer width="100%" height={180}>
                              <AreaChart data={teamChartData} margin={{top:5,right:5,left:-10,bottom:10}}>
                                <defs>
                                  <linearGradient id="mobTeamSalesG" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#16a34a" stopOpacity={0.3}/>
                                    <stop offset="95%" stopColor="#16a34a" stopOpacity={0}/>
                                  </linearGradient>
                                  <linearGradient id="mobTeamOrdG" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                                    <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                                  </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0"/>
                                <XAxis dataKey="date" tick={{fontSize:9}} interval={0} angle={-15} textAnchor="end" height={28}/>
                                <YAxis yAxisId="sales" tick={{fontSize:9}} tickFormatter={v=>`₹${v}`} width={42}/>
                                <YAxis yAxisId="orders" orientation="right" tick={{fontSize:9}} width={18}/>
                                <Tooltip content={({active,payload,label})=>{
                                  if(!active||!payload?.length) return null
                                  return <div style={{background:"#fff",border:"1px solid #e2e8f0",borderRadius:8,padding:"8px 12px",fontSize:11,boxShadow:"0 4px 12px #0001"}}>
                                    <div style={{fontWeight:700,marginBottom:4,color:"#1e293b"}}>{label}</div>
                                    {payload.map(p=>(
                                      <div key={p.dataKey} style={{color:p.color,fontWeight:600}}>
                                        {p.dataKey==="sales"?`💰 Team Sales: ₹${p.value?.toLocaleString("en-IN")}`:`📦 Orders: ${p.value}`}
                                      </div>
                                    ))}
                                  </div>
                                }}/>
                                <Legend wrapperStyle={{fontSize:9}}/>
                                <Area yAxisId="sales" type="monotone" dataKey="sales" stroke="#16a34a" strokeWidth={2} fill="url(#mobTeamSalesG)" dot={{fill:"#16a34a",r:3}} activeDot={{r:5}} name="Team Sales (₹)"/>
                                <Area yAxisId="orders" type="monotone" dataKey="orders" stroke="#f59e0b" strokeWidth={1.5} fill="url(#mobTeamOrdG)" dot={{fill:"#f59e0b",r:2}} activeDot={{r:4}} name="Orders"/>
                              </AreaChart>
                            </ResponsiveContainer>
                          )}
                          {/* Team orders list mobile */}
                          {teamOrders.slice(0,5).map((o,i)=>(
                            <div key={o._id||i} style={{display:"flex",justifyContent:"space-between",
                              alignItems:"center",padding:"8px 0",borderBottom:"1px solid #f1f5f9"}}>
                              <div>
                                <div style={{fontSize:12,fontWeight:600,color:"#1e293b"}}>{o.sellerId?.name||o.customerName||"Unknown"}</div>
                                <div style={{fontSize:10,color:"#94a3b8"}}>{new Date(o.createdAt).toLocaleDateString("en-IN",{day:"2-digit",month:"short"})}</div>
                              </div>
                              <div style={{textAlign:"right"}}>
                                <div style={{fontSize:12,fontWeight:800,color:"#16a34a"}}>₹{(o.total||0).toLocaleString("en-IN")}</div>
                                <div style={{fontSize:9,fontWeight:600,color:o.status==="confirmed"?"#16a34a":"#f59e0b"}}>{o.status}</div>
                              </div>
                            </div>
                          ))}
                        </>
                      )}
                    </>
                  )}
                </div>
        )}

              {/* Recent orders */}
              <div style={{background:"#fff",borderRadius:18,padding:16,boxShadow:"0 1px 8px #0001"}}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:10}}>
                  <div style={{fontWeight:700,fontSize:13,color:"#1e293b"}}>Recent Orders</div>
                  {orders.length>3 && <button onClick={()=>setTab("orders")} style={{fontSize:11,color:"#2563eb",background:"none",border:"none",cursor:"pointer",fontWeight:600}}>See All</button>}
                </div>
                {orders.length===0 ? <div style={{textAlign:"center",color:"#94a3b8",fontSize:13,padding:"12px 0"}}>Koi order nahi</div>
                : orders.slice(0,3).map(o=>(
                  <div key={o._id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:"1px solid #f1f5f9"}}>
                    <div>
                      <div style={{fontWeight:600,fontSize:13,color:"#1e293b"}}>{o.customerName||"—"}</div>
                      <div style={{fontSize:10,color:"#94a3b8"}}>{new Date(o.createdAt).toLocaleDateString("en-IN")}</div>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div style={{fontWeight:700,fontSize:14}}>₹{o.total}</div>
                      <div style={{fontSize:10,fontWeight:600,color:statusColor(o.status)}}>{o.status}</div>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* ORDERS */}
          {tab==="orders" && (
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              {loading ? <InlineLoader minHeight={100} />
              : orders.length===0 ? (
                <div style={{background:"#fff",borderRadius:18,padding:32,textAlign:"center",boxShadow:"0 1px 8px #0001"}}>
                  <div style={{fontSize:36,marginBottom:8}}>📭</div>
                  <div style={{color:"#94a3b8",fontSize:13}}>Koi order nahi abhi tak</div>
                </div>
              ) : orders.map(o=>(
                <div key={o._id} style={{background:"#fff",borderRadius:16,padding:14,boxShadow:"0 1px 6px #0001",borderLeft:`4px solid ${statusColor(o.status)}`}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
                    <div>
                      <div style={{fontWeight:700,fontSize:14,color:"#1e293b"}}>{o.customerName||"—"}</div>
                      <div style={{fontSize:11,color:"#94a3b8"}}>{o.phone}</div>
                    </div>
                    <div style={{textAlign:"right"}}>
                      <div style={{fontWeight:700,fontSize:16}}>₹{o.total}</div>
                      <div style={{fontSize:10,fontWeight:700,color:statusColor(o.status),textTransform:"capitalize"}}>{o.status}</div>
                    </div>
                  </div>
                  <div style={{fontSize:10,color:"#94a3b8",marginTop:8,paddingTop:6,borderTop:"1px solid #f8fafc"}}>
                    {new Date(o.createdAt).toLocaleString("en-IN")}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TEAM */}
          {tab==="team" && !isUser && (
            <div style={{display:"flex",flexDirection:"column",gap:10}}>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                <div style={{background:"#eff6ff",borderRadius:14,padding:"12px",textAlign:"center"}}>
                  <div style={{fontWeight:700,fontSize:22,color:"#2563eb"}}>{sellers.length}</div>
                  <div style={{fontSize:11,color:"#2563eb",fontWeight:600}}>Sellers</div>
                </div>
                <div style={{background:"#faf5ff",borderRadius:14,padding:"12px",textAlign:"center"}}>
                  <div style={{fontWeight:700,fontSize:22,color:"#9333ea"}}>{users.length}</div>
                  <div style={{fontSize:11,color:"#9333ea",fontWeight:600}}>Users</div>
                </div>
              </div>
              <div style={{display:"flex",gap:6}}>
                {[["all","All"],["seller","Sellers"],["user","Users"]].map(([k,l])=>(
                  <button key={k} onClick={()=>setRoleFilter(k)}
                    style={{flex:1,padding:"6px 4px",borderRadius:20,fontSize:11,fontWeight:700,border:"none",cursor:"pointer",
                      background:roleFilter===k?"#2563eb":"#f1f5f9",color:roleFilter===k?"#fff":"#64748b",transition:"all 0.2s"}}>
                    {l}
                  </button>
                ))}
              </div>
              <CollapsibleTeamTree
                downline={downline}
                rootUserId={user?._id || user?.id}
                isDark={isDark}
                roleStyles={{
                  seller: { badge: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
                  user:   { badge: "bg-purple-500/10 text-purple-500 border-purple-500/20" },
                  distributor: { badge: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
                }}
                roleFilter={roleFilter}
              />
            </div>
          )}

          {/* STORE */}
          {tab==="store" && <div style={{background:"#fff",borderRadius:18,padding:12,boxShadow:"0 1px 8px #0001"}}><Store/></div>}
        </div>

        {/* ── Modern Floating Dock Bottom Nav ── */}
        <div className="fixed bottom-3 inset-x-3 max-w-sm mx-auto z-40">
          <div className={`p-1.5 rounded-2xl border backdrop-blur-xl flex items-center justify-around shadow-2xl transition-all ${
            isDark
              ? "bg-[#111417]/95 border-white/10 shadow-black/80"
              : "bg-white/95 border-stone-200/90 shadow-stone-400/20"
          }`}>
            {mobileTabs.map(t => {
              const isActive = tab === t.key
              return (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={`flex-1 py-2 px-3 rounded-xl flex flex-col items-center justify-center gap-1 transition-all active:scale-95 ${
                    isActive
                      ? isDark
                        ? "bg-blue-500/15 text-blue-400 border border-blue-500/30"
                        : "bg-blue-50 text-blue-700 border border-blue-200"
                      : isDark
                        ? "text-stone-400 hover:text-stone-200"
                        : "text-stone-500 hover:text-stone-900"
                  }`}
                >
                  <span className="text-base leading-none">{t.icon}</span>
                  <span className="text-[10px] font-bold leading-none tracking-wide mt-0.5">{t.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    )
  }

  /* ============================================================
     DESKTOP LAYOUT — sidebar + content area
  ============================================================ */
  const desktopTabs = [
    {key:"overview",label:"📊 Overview"},
    {key:"orders",  label:"📋 My Orders"},
    ...(!isUser?[{key:"team",label:"👥 My Team"}]:[]),
    {key:"store",   label:"🛍️ Store"},
  ]

  return (
    <div className={`transition-colors duration-200 ${isDark ? "bg-[#090b0c] text-stone-200" : "bg-stone-50 text-stone-900"}`} style={{minHeight:"100vh",fontFamily:"system-ui,sans-serif"}}>
    <div style={{display:"flex",gap:24,maxWidth:1100,margin:"0 auto",padding:"32px 24px"}}>

      {/* ── Sidebar ── */}
      <div style={{width:260,flexShrink:0,display:"flex",flexDirection:"column",gap:16}}>

        {/* Profile card */}
        <div style={{background:"linear-gradient(135deg,#2563eb,#4f46e5)",borderRadius:20,padding:20,color:"#fff",boxShadow:"0 4px 20px #2563eb30"}}>
          <div style={{width:56,height:56,borderRadius:"50%",background:"rgba(255,255,255,0.2)",display:"flex",alignItems:"center",justifyContent:"center",padding:2,marginBottom:12,border:"1px solid rgba(255,255,255,0.35)",overflow:"hidden"}}>
            <EducaLogo size={50} />
          </div>
          <div style={{fontWeight:700,fontSize:18}}>{user.fullName || user.name}</div>
          {user.name && user.name !== user.fullName && (
            <div style={{opacity:0.9,fontSize:12,fontFamily:"monospace",marginTop:2}}>🆔 {user.name}</div>
          )}
          <div style={{opacity:0.75,fontSize:12,marginTop:2,textTransform:"capitalize"}}>{user.role === "super_ds" ? "Super DS" : user.role === "seller" ? "Direct Seller (DS)" : user.role}</div>
        </div>

        {/* Quick stats */}
        <div style={{
          background: isDark ? "#111417" : "#fff",
          borderRadius: 20,
          padding: 16,
          border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0"}`,
          boxShadow: isDark ? "0 4px 20px rgba(0,0,0,0.4)" : "0 2px 12px #0001"
        }}>
          {[
            {label:"Total Orders",value:orders.length,          color:"#2563eb"},
            {label:"Total Sales", value:`₹${totalSales.toLocaleString("en-IN")}`,color:"#16a34a"},
            {label:"Pending",     value:pending,                 color:"#d97706"},
            {label:"Confirmed",   value:confirmed.length,        color:"#16a34a"},
            {label:"Team Size",   value:downline.length,         color:"#9333ea"},
          ].map((s,i)=>(
            <div key={s.label} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"10px 0",borderBottom:i<4?"1px solid #f8fafc":"none"}}>
              <span style={{fontSize:13,color:"#64748b",fontWeight:500}}>{s.label}</span>
              <span style={{fontSize:15,fontWeight:700,color:s.color}}>{s.value}</span>
            </div>
          ))}
        </div>

        {/* Nav */}
        <div style={{
          background: isDark ? "#111417" : "#fff",
          borderRadius: 20,
          padding: "8px",
          border: `1px solid ${isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0"}`,
          boxShadow: isDark ? "0 4px 20px rgba(0,0,0,0.4)" : "0 2px 12px #0001"
        }}>
          {desktopTabs.map(t=>(
            <button key={t.key} onClick={()=>setTab(t.key)}
              style={{width:"100%",textAlign:"left",padding:"11px 14px",borderRadius:12,border:"none",cursor:"pointer",fontSize:13,fontWeight:600,marginBottom:2,
                background:tab===t.key?(isDark?"rgba(59,130,246,0.15)":"#eff6ff"):"transparent",color:tab===t.key?(isDark?"#60a5fa":"#2563eb"):(isDark?"#94a3b8":"#64748b"),transition:"all 0.15s"}}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Main Content ── */}
      <div style={{flex:1,minWidth:0,display:"flex",flexDirection:"column",gap:20}}>

        {/* OVERVIEW */}
        {tab==="overview" && (
          <>
          <RankProgressCard setPage={setPage} />
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16}}>
              {[
                {label:"Pending",  v:pending,         bg:"#fffbeb",c:"#d97706"},
                {label:"Confirmed",v:confirmed.length,bg:"#f0fdf4",c:"#16a34a"},
                {label:"Rejected", v:rejected,        bg:"#fef2f2",c:"#dc2626"},
              ].map(s=>(
                <div key={s.label} style={{background:s.bg,borderRadius:16,padding:20,textAlign:"center",boxShadow:"0 2px 8px #0001"}}>
                  <div style={{fontWeight:700,fontSize:32,color:s.c}}>{s.v}</div>
                  <div style={{fontSize:13,color:s.c,fontWeight:600,opacity:0.8,marginTop:4}}>{s.label}</div>
                </div>
              ))}
            </div>

            {(chartData.length>0 || downline.length>0) && (
              <div style={{background:"#fff",borderRadius:20,padding:24,boxShadow:"0 2px 12px #0001"}}>
                {/* Tab Toggle */}
                <div style={{display:"flex",gap:8,marginBottom:16}}>
                  {[["my","📈 My Performance"],["team","👥 My Team Performance"]].map(([k,label])=>(
                    <button key={k} onClick={()=>setPerfTab(k)}
                      style={{flex:1,padding:"8px 0",borderRadius:10,border:"none",cursor:"pointer",fontSize:13,fontWeight:700,
                        background: perfTab===k ? "#2563eb" : "#f1f5f9",
                        color: perfTab===k ? "#fff" : "#64748b",
                        boxShadow: perfTab===k ? "0 2px 8px #2563eb44" : "none"
                      }}>{label}</button>
                  ))}
                </div>
                {perfTab==="my" ? (
                  <>
                    <div style={{display:"flex",gap:8,marginBottom:12}}>
                      {[
                        {label:"Total Sales",value:`₹${confirmed.reduce((s,o)=>s+(o.total||0),0).toLocaleString("en-IN")}`,color:"#2563eb",icon:"💰"},
                        {label:"Orders",value:confirmed.length,color:"#16a34a",icon:"📦"},
                        {label:"Avg/Order",value:`₹${confirmed.length?Math.round(confirmed.reduce((s,o)=>s+(o.total||0),0)/confirmed.length):0}`,color:"#f59e0b",icon:"📊"},
                        {label:"Items Sold",value:confirmed.reduce((s,o)=>s+(o.items||[]).reduce((a,i)=>a+(i.qty||1),0),0),color:"#7c3aed",icon:"🛒"},
                      ].map(s=>(
                        <div key={s.label} style={{flex:1,background:"#f8fafc",borderRadius:10,padding:"10px",textAlign:"center"}}>
                          <div style={{fontSize:14}}>{s.icon}</div>
                          <div style={{fontSize:16,fontWeight:800,color:s.color}}>{s.value}</div>
                          <div style={{fontSize:10,color:"#94a3b8",marginTop:2}}>{s.label}</div>
                        </div>
                      ))}
                    </div>
                    <ResponsiveContainer width="100%" height={220}>
                      <AreaChart data={chartData} margin={{top:5,right:10,left:0,bottom:10}}>
                        <defs>
                          <linearGradient id="deskSalesG" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#2563eb" stopOpacity={0.25}/>
                            <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                          </linearGradient>
                          <linearGradient id="deskOrderG" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#16a34a" stopOpacity={0.2}/>
                            <stop offset="95%" stopColor="#16a34a" stopOpacity={0}/>
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                        <XAxis dataKey="date" tick={{fontSize:11}} angle={-15} textAnchor="end" height={35}/>
                        <YAxis yAxisId="sales" tick={{fontSize:11}} tickFormatter={v=>`₹${v}`} width={55}/>
                        <YAxis yAxisId="orders" orientation="right" tick={{fontSize:11}} width={30}/>
                        <Tooltip content={({active,payload,label})=>{
                          if(!active||!payload?.length) return null
                          return <div style={{background:"#fff",border:"1px solid #e2e8f0",borderRadius:10,padding:"10px 14px",fontSize:12,boxShadow:"0 4px 16px #0002"}}>
                            <div style={{fontWeight:800,marginBottom:6,color:"#1e293b",borderBottom:"1px solid #f1f5f9",paddingBottom:4}}>{label}</div>
                            {payload.map(p=>(
                              <div key={p.dataKey} style={{color:p.color,fontWeight:600,marginTop:3}}>
                                {p.dataKey==="sales"?`💰 Sales: ₹${p.value?.toLocaleString("en-IN")}`:p.dataKey==="orders"?`📦 Orders: ${p.value}`:`🛒 Items: ${p.value}`}
                              </div>
                            ))}
                          </div>
                        }}/>
                        <Legend wrapperStyle={{fontSize:11,paddingTop:8}}/>
                        <Area yAxisId="sales" type="monotone" dataKey="sales" stroke="#2563eb" strokeWidth={2.5} fill="url(#deskSalesG)" dot={{fill:"#2563eb",r:4}} activeDot={{r:6}} name="Sales (₹)"/>
                        <Area yAxisId="orders" type="monotone" dataKey="orders" stroke="#16a34a" strokeWidth={2} fill="url(#deskOrderG)" dot={{fill:"#16a34a",r:3}} activeDot={{r:5}} name="Orders"/>
                      </AreaChart>
                    </ResponsiveContainer>
                  </>
                ) : (
                  <>
                    <div style={{display:"flex",gap:8,marginBottom:12}}>
                      {[
                        {label:"Team Size",value:downline.length,color:"#7c3aed",icon:"👥"},
                        {label:"Sellers",value:downline.filter(u=>u.role==="seller").length,color:"#2563eb",icon:"🛍️"},
                        {label:"Users",value:downline.filter(u=>u.role==="user").length,color:"#16a34a",icon:"👤"},
                      ].map(s=>(
                        <div key={s.label} style={{flex:1,background:"#f8fafc",borderRadius:10,padding:"10px",textAlign:"center"}}>
                          <div style={{fontSize:14}}>{s.icon}</div>
                          <div style={{fontSize:16,fontWeight:800,color:s.color}}>{s.value}</div>
                          <div style={{fontSize:10,color:"#94a3b8",marginTop:2}}>{s.label}</div>
                        </div>
                      ))}
                    </div>
                    {downline.length===0 ? (
                      <div style={{textAlign:"center",padding:"60px 0",color:"#94a3b8",fontSize:14}}>👥 Abhi team mein koi nahi hai</div>
                    ) : teamChartData.length===0 ? (
                      <div style={{textAlign:"center",padding:"60px 0",color:"#94a3b8",fontSize:14}}>📊 Team ne abhi koi order nahi kiya</div>
                    ) : (
                      <ResponsiveContainer width="100%" height={220}>
                        <AreaChart data={teamChartData} margin={{top:5,right:10,left:0,bottom:10}}>
                          <defs>
                            <linearGradient id="deskTeamSalesG" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#16a34a" stopOpacity={0.25}/>
                              <stop offset="95%" stopColor="#16a34a" stopOpacity={0}/>
                            </linearGradient>
                            <linearGradient id="deskTeamOrdG" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#f59e0b" stopOpacity={0.2}/>
                              <stop offset="95%" stopColor="#f59e0b" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9"/>
                          <XAxis dataKey="date" tick={{fontSize:11}} angle={-15} textAnchor="end" height={35}/>
                          <YAxis yAxisId="sales" tick={{fontSize:11}} tickFormatter={v=>teamChartData[0]?.isCount?`${v}`:`₹${v}`} width={55}/>
                          <YAxis yAxisId="orders" orientation="right" tick={{fontSize:11}} width={30}/>
                          <Tooltip content={({active,payload,label})=>{
                            if(!active||!payload?.length) return null
                            const isCount=payload[0]?.payload?.isCount
                            return <div style={{background:"#fff",border:"1px solid #e2e8f0",borderRadius:10,padding:"10px 14px",fontSize:12,boxShadow:"0 4px 16px #0002"}}>
                              <div style={{fontWeight:800,marginBottom:6,color:"#1e293b",borderBottom:"1px solid #f1f5f9",paddingBottom:4}}>{label}</div>
                              {payload.map(p=>(
                                <div key={p.dataKey} style={{color:p.color,fontWeight:600,marginTop:3}}>
                                  {isCount?`👥 Joins: ${p.value}`:p.dataKey==="sales"?`💰 Team Sales: ₹${p.value?.toLocaleString("en-IN")}`:`📦 Orders: ${p.value}`}
                                </div>
                              ))}
                            </div>
                          }}/>
                          <Legend wrapperStyle={{fontSize:11,paddingTop:8}}/>
                          <Area yAxisId="sales" type="monotone" dataKey="sales" stroke="#16a34a" strokeWidth={2.5} fill="url(#deskTeamSalesG)" dot={{fill:"#16a34a",r:4}} activeDot={{r:6}} name={teamChartData[0]?.isCount?"New Joins":"Team Sales (₹)"}/>
                          <Area yAxisId="orders" type="monotone" dataKey="orders" stroke="#f59e0b" strokeWidth={2} fill="url(#deskTeamOrdG)" dot={{fill:"#f59e0b",r:3}} activeDot={{r:5}} name="Orders"/>
                        </AreaChart>
                      </ResponsiveContainer>
                    )}
                  </>
                )}

                  {/* Team Orders List */}
                  {perfTab==="team" && teamOrders.length > 0 && (
                    <div style={{marginTop:16}}>
                      <div style={{fontWeight:700,fontSize:13,color:"#1e293b",marginBottom:10,
                        display:"flex",justifyContent:"space-between"}}>
                        <span>📋 Team Orders ({teamOrders.length})</span>
                        <span style={{fontSize:11,color:"#94a3b8"}}>Latest first</span>
                      </div>
                      <div style={{display:"flex",flexDirection:"column",gap:6}}>
                        {teamOrders.slice(0,10).map((o,i)=>(
                          <div key={o._id||i} style={{display:"flex",alignItems:"center",
                            justifyContent:"space-between",padding:"10px 12px",borderRadius:10,
                            background:"#f8fafc",border:"1px solid #e2e8f0",flexWrap:"wrap",gap:6}}>
                            <div style={{flex:1,minWidth:0}}>
                              <div style={{fontSize:12,fontWeight:700,color:"#1e293b"}}>
                                {o.sellerId?.name||o.customerName||"Unknown"}
                                <span style={{fontSize:10,color:"#94a3b8",marginLeft:5,
                                  background:"#f1f5f9",borderRadius:4,padding:"1px 5px"}}>
                                  {o.sellerId?.role||"user"}
                                </span>
                              </div>
                              <div style={{fontSize:10,color:"#64748b",marginTop:2}}>
                                {new Date(o.createdAt).toLocaleDateString("en-IN",{day:"2-digit",month:"short"})}
                                &nbsp;·&nbsp;{(o.items||[]).length} items
                              </div>
                            </div>
                            <div style={{textAlign:"right",flexShrink:0}}>
                              <div style={{fontSize:13,fontWeight:800,color:"#16a34a"}}>₹{(o.total||0).toLocaleString("en-IN")}</div>
                              <div style={{fontSize:10,fontWeight:600,display:"inline-block",borderRadius:4,padding:"1px 6px",marginTop:2,
                                color:o.status==="confirmed"?"#16a34a":o.status==="pending"?"#f59e0b":"#ef4444",
                                background:o.status==="confirmed"?"#f0fdf4":o.status==="pending"?"#fefce8":"#fef2f2"
                              }}>{o.status}</div>
                            </div>
                          </div>
                        ))}
                        {teamOrders.length > 10 && (
                          <div style={{textAlign:"center",fontSize:11,color:"#94a3b8",padding:"6px"}}>
                            + {teamOrders.length-10} more orders
                          </div>
                        )}
                      </div>
                    </div>
                  )}
              </div>
            )}

            <div style={{background:"#fff",borderRadius:20,padding:24,boxShadow:"0 2px 12px #0001"}}>
              <div style={{fontWeight:700,fontSize:15,color:"#1e293b",marginBottom:12}}>🕐 Recent Orders</div>
              {orders.length===0 ? <div style={{color:"#94a3b8",textAlign:"center",padding:20}}>Koi order nahi</div>
              : orders.slice(0,5).map(o=>(
                <div key={o._id} style={{display:"flex",justifyContent:"space-between",alignItems:"center",padding:"12px 0",borderBottom:"1px solid #f8fafc"}}>
                  <div>
                    <div style={{fontWeight:600,fontSize:14,color:"#1e293b"}}>{o.customerName}</div>
                    <div style={{fontSize:11,color:"#94a3b8"}}>{new Date(o.createdAt).toLocaleDateString("en-IN")}</div>
                  </div>
                  <div style={{textAlign:"right"}}>
                    <div style={{fontWeight:700,fontSize:15}}>₹{o.total}</div>
                    <div style={{fontSize:11,fontWeight:600,color:statusColor(o.status),textTransform:"capitalize"}}>{o.status}</div>
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ORDERS */}
        {tab==="orders" && (
          <div style={{background:"#fff",borderRadius:20,padding:24,boxShadow:"0 2px 12px #0001"}}>
            <div style={{fontWeight:700,fontSize:16,color:"#1e293b",marginBottom:16}}>All Orders</div>
            {loading ? <InlineLoader minHeight={100} />
            : orders.length===0 ? <div style={{color:"#94a3b8",textAlign:"center",padding:32,fontSize:14}}>📭 Koi order nahi abhi tak</div>
            : (
              <table style={{width:"100%",borderCollapse:"collapse"}}>
                <thead>
                  <tr style={{background:"#f8fafc"}}>
                    {["Customer","Phone","Total","Status","Date"].map(h=>(
                      <th key={h} style={{padding:"10px 12px",textAlign:"left",fontSize:11,fontWeight:700,color:"#64748b",textTransform:"uppercase",letterSpacing:0.5}}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {orders.map(o=>(
                    <tr key={o._id} style={{borderBottom:"1px solid #f1f5f9"}}>
                      <td style={{padding:"12px",fontSize:13,fontWeight:600,color:"#1e293b"}}>{o.customerName}</td>
                      <td style={{padding:"12px",fontSize:12,color:"#64748b"}}>{o.phone}</td>
                      <td style={{padding:"12px",fontSize:14,fontWeight:700}}>₹{o.total}</td>
                      <td style={{padding:"12px"}}>
                        <span style={{fontSize:11,padding:"3px 8px",borderRadius:20,fontWeight:700,background:o.status==="confirmed"?"#f0fdf4":o.status==="rejected"?"#fef2f2":"#fffbeb",color:statusColor(o.status),textTransform:"capitalize"}}>{o.status}</span>
                      </td>
                      <td style={{padding:"12px",fontSize:11,color:"#94a3b8"}}>{new Date(o.createdAt).toLocaleDateString("en-IN")}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}

        {/* TEAM */}
        {tab==="team" && !isUser && (
          <div style={{background:"#fff",borderRadius:20,padding:24,boxShadow:"0 2px 12px #0001"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:16}}>
              <div style={{fontWeight:700,fontSize:16,color:"#1e293b"}}>My Team ({downline.length})</div>
              <div style={{display:"flex",gap:6}}>
                {[["all","All"],["seller","Sellers"],["user","Users"]].map(([k,l])=>(
                  <button key={k} onClick={()=>setRoleFilter(k)}
                    style={{padding:"5px 14px",borderRadius:20,fontSize:12,fontWeight:600,border:"none",cursor:"pointer",background:roleFilter===k?"#2563eb":"#f1f5f9",color:roleFilter===k?"#fff":"#64748b"}}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
            <CollapsibleTeamTree
              downline={downline}
              rootUserId={user?._id || user?.id}
              isDark={isDark}
              roleStyles={{
                seller: { badge: "bg-blue-500/10 text-blue-500 border-blue-500/20" },
                user:   { badge: "bg-purple-500/10 text-purple-500 border-purple-500/20" },
                distributor: { badge: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20" },
              }}
              roleFilter={roleFilter}
            />
          </div>
        )}

        {/* STORE */}
        {tab==="store" && <div style={{background:"#fff",borderRadius:20,padding:20,boxShadow:"0 2px 12px #0001"}}><Store/></div>}
      </div>
    </div>
  </div>
  )
}
