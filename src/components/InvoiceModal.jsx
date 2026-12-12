import { useState, useEffect, useRef } from "react"
import jsPDF from "jspdf"
import html2canvas from "html2canvas"
import { FESTIVAL_GROUPS, getThemeById } from "../data/festiveThemes.js"
import { useAuth } from "../context/AuthContext"
import EducaLogo from "./EducaLogo"

const STATUS_META = {
  pending:       { type:"PROFORMA INVOICE",        badge:"PENDING",   badgeBg:"#fff7ed", badgeColor:"#c2410c", watermark:"PROFORMA"    },
  dist_approved: { type:"ACKNOWLEDGEMENT INVOICE",  badge:"STAGE 1",  badgeBg:"#eff6ff", badgeColor:"#1d4ed8", watermark:"ACKNOWLEDGED" },
  confirmed:     { type:"TAX INVOICE",              badge:"CONFIRMED", badgeBg:"#f0fdf4", badgeColor:"#15803d", watermark:"CONFIRMED"    },
  rejected:      { type:"CANCELLATION NOTICE",      badge:"CANCELLED", badgeBg:"#fef2f2", badgeColor:"#dc2626", watermark:"CANCELLED"   },
}

const fmt     = (n) => Number(n||0).toLocaleString("en-IN",{minimumFractionDigits:2,maximumFractionDigits:2})
const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"}) : "—"
const fmtDT   = (d) => d ? new Date(d).toLocaleString("en-IN",{day:"2-digit",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}) : "—"
const getInvNo = (id,status) => {
  const s={pending:"PRO",dist_approved:"ACK",confirmed:"INV",rejected:"CAN"}[status]||"ORD"
  return `${s}-${(id||"").slice(-8).toUpperCase()}`
}

/* ⭐ Line-style SVG icons — emoji ki jagah, taaki PDF me hamesha
   crisp/saaf render ho (fonts/color-emoji ka koi bharosa nahi hota) */
function StepIcon({ type, color, size=15 }) {
  const p = { width:size, height:size, viewBox:"0 0 24 24", fill:"none", stroke:color,
    strokeWidth:2.6, strokeLinecap:"round", strokeLinejoin:"round" }
  if (type==="cart")  return (<svg {...p}><circle cx="9" cy="20" r="1.3" fill={color} stroke="none"/><circle cx="17" cy="20" r="1.3" fill={color} stroke="none"/><path d="M2.5 3h2l2.3 12a2 2 0 0 0 2 1.6h8a2 2 0 0 0 2-1.6L20.5 7H6"/></svg>)
  if (type==="check")  return (<svg {...p}><polyline points="4 12.5 9.5 18 20 6"/></svg>)
  if (type==="flag")  return (<svg {...p}><path d="M5 3v18"/><path d="M5 4.5h12.5l-2.3 4 2.3 4H5"/></svg>)
  if (type==="cross")  return (<svg {...p}><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>)
  if (type==="phone")  return (<svg {...p}><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6 19.8 19.8 0 0 1-3.1-8.7A2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.3 1.8.6 2.7a2 2 0 0 1-.4 2.1L8 9.9a16 16 0 0 0 6 6l1.4-1.4a2 2 0 0 1 2.1-.4c.9.3 1.8.5 2.7.6a2 2 0 0 1 1.8 2.2Z"/></svg>)
  if (type==="mail")   return (<svg {...p}><rect x="2.5" y="4.5" width="19" height="15" rx="2.2"/><path d="M2.5 6.5l9.5 7 9.5-7"/></svg>)
  if (type==="pin")    return (<svg {...p}><path d="M20 10.5c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10.5" r="2.6"/></svg>)
  return null
}

/* ══════════════════════════════════════
   NORMAL A4 INVOICE
══════════════════════════════════════ */
function NormalInvoice({ order, settings, theme, invNo, meta, viewerRole }) {
  const items         = order.items||[]
  const rawItemSub    = items.reduce((s,i)=>s+(i.price||0)*(i.qty||i.quantity||1),0)
  const subtotal      = Number(order.subtotal || rawItemSub)
  const discountTotal = Number(order.discountTotal ?? items.reduce((s,i)=>s+Number(i.sellerDiscount||0),0))
  const total         = order.total ?? Math.max(0, subtotal - discountTotal)
  const showDRPBox    = ["seller", "super_ds", "admin", "semi_admin"].includes(viewerRole) && ((order.drpGrossTotal || 0) > 0 || discountTotal > 0)
  const netDRP        = Number(order.drpNetTotal ?? Math.max(0, (order.drpGrossTotal || 0) - discountTotal))
  const tc            = theme||null
  const headerBg = tc ? tc.gradient : (settings?.themeColor||"#1e293b")
  const paperBg  = tc?.paperBg||"#fff"
  const accent   = tc?.accent||(settings?.themeColor||"#1e293b")
  const border   = tc?.border||"#e2e8f0"

  const showBehalf = settings?.showBehalfInfo !== false
  const orderedFor = showBehalf && order.onBehalfOfId
    ? { name:order.onBehalfOfName, role:order.onBehalfOfRole } : null
  const placedBy = showBehalf && order.onBehalfOfId
    ? { name:order.placedByName, role:order.placedByRole } : null

  const customTop    = (settings?.customFields||[]).filter(f=>f.position==="top"||!f.position)
  const customBottom = (settings?.customFields||[]).filter(f=>f.position==="bottom")

  return (
    <div style={{background:paperBg,borderRadius:16,overflow:"hidden",minWidth:680,
      boxShadow:"0 4px 24px rgba(0,0,0,0.12)",position:"relative",fontFamily:"'Segoe UI',Arial,sans-serif"}}>

      {/* Watermark */}
      <div style={{position:"absolute",top:"50%",left:"50%",transform:"translate(-50%,-50%) rotate(-30deg)",
        fontSize:80,fontWeight:900,opacity:0.04,color:accent,pointerEvents:"none",
        letterSpacing:8,whiteSpace:"nowrap",userSelect:"none",zIndex:0}}>
        {meta.watermark}
      </div>

      {/* Festive top banner */}
      {tc?.topBanner && (
        <div style={{background:accent,padding:"7px 0",textAlign:"center",fontSize:18,letterSpacing:6,color:"#fff"}}>
          {tc.topBanner}
        </div>
      )}

      {/* HEADER */}
      <div style={{background:headerBg,padding:"28px 32px",position:"relative",overflow:"hidden"}}>
        <div style={{position:"absolute",top:-50,right:-50,width:200,height:200,borderRadius:"50%",background:"rgba(255,255,255,0.07)"}}/>
        <div style={{position:"absolute",bottom:-70,right:30,width:140,height:140,borderRadius:"50%",background:"rgba(255,255,255,0.04)"}}/>

        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",position:"relative",zIndex:1}}>
          <div>
            <div style={{marginBottom:10}}>
              <EducaLogo size={56} color="#fbbf24" />
            </div>
            <div style={{color:"#fff",fontWeight:900,fontSize:22,letterSpacing:-0.5}}>
              {settings?.companyName||"EDUCA VEDA"}
            </div>
            {settings?.tagline&&<div style={{color:"rgba(255,255,255,0.75)",fontSize:12,marginTop:3}}>{settings.tagline}</div>}
            {settings?.address&&<div style={{color:"rgba(255,255,255,0.6)",fontSize:11,marginTop:6,maxWidth:280,lineHeight:1.5}}>{settings.address}</div>}
            <div style={{marginTop:6,display:"flex",gap:14,flexWrap:"wrap"}}>
              {settings?.phone&&<span style={{color:"rgba(255,255,255,0.75)",fontSize:11,display:"inline-flex",alignItems:"center",gap:5}}><StepIcon type="phone" color="rgba(255,255,255,0.75)" size={11}/> {settings.phone}</span>}
              {settings?.email&&<span style={{color:"rgba(255,255,255,0.75)",fontSize:11,display:"inline-flex",alignItems:"center",gap:5}}><StepIcon type="mail" color="rgba(255,255,255,0.75)" size={11}/> {settings.email}</span>}
            </div>
            {settings?.gst&&<div style={{marginTop:4,color:"rgba(255,255,255,0.6)",fontSize:11,fontFamily:"monospace"}}>GST: {settings.gst}</div>}
          </div>

          <div style={{textAlign:"right"}}>
            {(() => {
              const badgeW = meta.badge.length * 8.5 + 34
              return (
                <svg width={badgeW} height="30" style={{marginBottom:12,filter:"drop-shadow(0 2px 6px rgba(0,0,0,0.2))"}}>
                  <rect x="0" y="0" width={badgeW} height="30" rx="15" fill={meta.badgeBg} />
                  <text x={badgeW/2} y="15" textAnchor="middle" dominantBaseline="central"
                    fontSize="11" fontWeight="900" fill={meta.badgeColor} fontFamily="'Segoe UI',Arial,sans-serif" letterSpacing="0.3">
                    {meta.badge}
                  </text>
                </svg>
              )
            })()}
            <div style={{color:"#fff",fontWeight:900,fontSize:20,marginBottom:4}}>{meta.type}</div>
            <div style={{color:"rgba(255,255,255,0.85)",fontWeight:700,fontSize:14,fontFamily:"monospace"}}>#{invNo}</div>
            <div style={{marginTop:10,color:"rgba(255,255,255,0.65)",fontSize:11}}>
              <div>Date: {fmtDate(order.createdAt)}</div>
              {order.status==="confirmed"&&order.confirmedAt&&<div>Confirmed: {fmtDate(order.confirmedAt)}</div>}
              {order.distributorApproved&&order.distributorApprovedAt&&<div>Dist. Approved: {fmtDate(order.distributorApprovedAt)}</div>}
              {order.status==="rejected"&&order.rejectedAt&&<div>Rejected: {fmtDate(order.rejectedAt)}</div>}
            </div>
          </div>
        </div>
      </div>

      {/* STAGE TRACKER */}
      <div style={{background:tc?`${paperBg}cc`:"#f8fafc",borderBottom:`1px solid ${border}`,padding:"16px 32px"}}>
        <div style={{display:"flex",alignItems:"center"}}>
          {(order.requiresVendorApproval ? [
            {key:"pending",label:"Order Placed",icon:"cart"},
            {key:"dist_approved",label:"Dist. Approved",icon:"check"},
            {key:"vendor_approved",label:"Vendor Approved",icon:"check"},
            {key:"confirmed",label:"Admin Final Confirmed",icon:"flag"},
          ] : [
            {key:"pending",label:"Order Placed",icon:"cart"},
            {key:"dist_approved",label:"Dist. Approved",icon:"check"},
            {key:"confirmed",label:"Confirmed",icon:"flag"},
          ]).map((stage,idx,arr)=>{
            const order2 = arr.map(s => s.key)
            const curIdx=order.status==="rejected"?-1:order2.indexOf(order.status)
            const isDone=order2.indexOf(stage.key)<curIdx
            const isCur=stage.key===order.status
            return (
              <div key={stage.key} style={{display:"flex",alignItems:"center",flex:1}}>
                <div style={{display:"flex",flexDirection:"column",alignItems:"center",minWidth:80}}>
                  <div style={{width:34,height:34,borderRadius:"50%",display:"flex",alignItems:"center",justifyContent:"center",
                    fontSize:14,fontWeight:800,border:"2px solid",
                    background:order.status==="rejected"?"#fef2f2":isDone?accent:isCur?accent:"#fff",
                    borderColor:order.status==="rejected"?"#fca5a5":isDone?accent:isCur?accent:border,
                    color:order.status==="rejected"?"#dc2626":(isDone||isCur)?"#fff":"#94a3b8",
                    boxShadow:isCur?`0 0 0 4px ${accent}25`:"none"}}>
                    {order.status==="rejected"
                      ? <StepIcon type="cross" color="#dc2626" />
                      : isDone
                        ? <StepIcon type="check" color="#fff" />
                        : <StepIcon type={stage.icon} color={isCur?"#fff":"#94a3b8"} />}
                  </div>
                  <div style={{fontSize:10,marginTop:4,fontWeight:isCur?800:500,textAlign:"center",
                    color:isCur?accent:isDone?accent:"#94a3b8"}}>
                    {stage.label}
                  </div>
                </div>
                {idx<arr.length-1&&(
                  <div style={{flex:1,height:2.5,background:isDone?accent:border,margin:"0 4px",marginBottom:18,borderRadius:2}}/>
                )}
              </div>
            )
          })}
          {order.status==="rejected"&&(
            <div style={{marginLeft:12,background:"#fef2f2",borderRadius:8,padding:"4px 14px",
              display:"inline-flex",alignItems:"center",gap:6,
              fontSize:11,fontWeight:700,color:"#dc2626",border:"1.5px solid #fca5a5"}}>
              <StepIcon type="cross" color="#dc2626" size={11}/> CANCELLED
            </div>
          )}
        </div>
      </div>

      {/* CUSTOM FIELDS — TOP */}
      {customTop.length>0&&(
        <div style={{padding:"14px 32px 0",display:"flex",gap:8,flexWrap:"wrap"}}>
          {customTop.map((f,i)=>(
            <div key={i} style={{background:tc?`${accent}12`:"#f0f9ff",borderRadius:8,padding:"8px 14px",
              border:`1px solid ${tc?.accent||"#bae6fd"}40`,flex:"1 1 180px",minWidth:150}}>
              <div style={{fontSize:9,fontWeight:800,color:tc?.accent||"#0ea5e9",letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:3}}>{f.label}</div>
              <div style={{fontSize:13,fontWeight:700,color:"#1e293b"}}>{f.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* PARTIES */}
      <div style={{display:"grid",gridTemplateColumns:settings?.showSellerDetails !== false ? "1fr 1fr 1fr" : "1fr 1fr",borderBottom:`1px solid ${border}`}}>

        {/* BILL TO */}
        <div style={{padding:"18px 22px",borderRight:`1px solid ${border}`}}>
          <div style={{fontSize:9,fontWeight:800,color:"#94a3b8",letterSpacing:"0.1em",marginBottom:6,textTransform:"uppercase"}}>Bill To / Buyer</div>
          
          {/* 1. Name */}
          <div style={{fontWeight:800,fontSize:14,color:"#1e293b"}}>
            {order.customerFullName || order.userId?.fullName || order.customerName || "Customer"}
          </div>

          {/* 2. ID */}
          {order.userId?.name && order.userId.name !== (order.customerFullName || order.customerName) && (
            <div style={{fontSize:11,fontWeight:700,color:"#0284c7",fontFamily:"monospace",marginTop:2}}>
              🆔 ID: {order.userId.name}
            </div>
          )}

          {/* 3. Email */}
          {order.userId?.email && (
            <div style={{fontSize:10.5,color:"#64748b",marginTop:2,wordBreak:"break-all"}}>
              {order.userId.email}
            </div>
          )}

          {order.phone&&<div style={{fontSize:11.5,color:"#64748b",marginTop:4,display:"flex",alignItems:"center",gap:5}}><StepIcon type="phone" color="#64748b" size={11}/> {order.phone}</div>}
          {order.address&&<div style={{fontSize:11,color:"#64748b",marginTop:4,lineHeight:1.4,display:"flex",alignItems:"flex-start",gap:5}}><span style={{marginTop:2,flexShrink:0}}><StepIcon type="pin" color="#64748b" size={11}/></span>{order.address}</div>}

          {/* BEHALF INFO — toggleable by admin */}
          {orderedFor&&(
            <div style={{marginTop:10,borderTop:`1px dashed ${border}`,paddingTop:10}}>
              <div style={{background:tc?`${accent}15`:"#eff6ff",borderRadius:8,padding:"8px 10px",
                marginBottom:6,border:`1px solid ${tc?.accent||"#bfdbfe"}50`}}>
                <div style={{fontSize:9,fontWeight:800,color:accent,letterSpacing:"0.06em",marginBottom:3,textTransform:"uppercase"}}>
                  📦 Ordered For
                </div>
                <div style={{fontWeight:700,fontSize:12.5,color:"#1e293b"}}>
                  {orderedFor.fullName || orderedFor.name}
                </div>
                {orderedFor.fullName && orderedFor.fullName !== orderedFor.name && (
                  <div style={{fontWeight:600,fontSize:10.5,color:"#64748b",fontFamily:"monospace"}}>ID: {orderedFor.name}</div>
                )}
                <div style={{fontSize:10,color:"#64748b",textTransform:"capitalize",marginTop:1}}>{orderedFor.role}</div>
              </div>
              <div style={{background:tc?`${accent}10`:"#f0fdf4",borderRadius:8,padding:"8px 10px",
                border:`1px solid ${tc?.accent||"#86efac"}50`}}>
                <div style={{fontSize:9,fontWeight:800,color:accent,letterSpacing:"0.06em",marginBottom:3,textTransform:"uppercase"}}>
                  ✍️ Placed By
                </div>
                <div style={{fontWeight:700,fontSize:12.5,color:"#1e293b"}}>
                  {placedBy.fullName || placedBy.name}
                </div>
                {placedBy.fullName && placedBy.fullName !== placedBy.name && (
                  <div style={{fontWeight:600,fontSize:10.5,color:"#64748b",fontFamily:"monospace"}}>ID: {placedBy.name}</div>
                )}
                <div style={{fontSize:10,color:"#64748b",textTransform:"capitalize",marginTop:1}}>{placedBy.role}</div>
              </div>
            </div>
          )}
        </div>

        {/* SELLER */}
        {settings?.showSellerDetails !== false && (
          <div style={{padding:"18px 22px",borderRight:`1px solid ${border}`}}>
            <div style={{fontSize:9,fontWeight:800,color:"#94a3b8",letterSpacing:"0.1em",marginBottom:6,textTransform:"uppercase"}}>Seller</div>
            
            {/* 1. Name */}
            {settings?.showSellerName !== false && (
              <div style={{fontWeight:800,fontSize:14,color:"#1e293b"}}>
                {order.sellerId?.fullName || order.sellerFullName || order.sellerName || order.sellerId?.name || "—"}
              </div>
            )}

            {/* 2. ID */}
            {order.sellerId?.name && (settings?.showSellerId !== false || settings?.showSellerName === false) && (
              <div style={{fontSize: settings?.showSellerName === false ? 13 : 11, fontWeight:800, color:"#059669", fontFamily:"monospace", marginTop:2}}>
                🆔 {settings?.showSellerName === false ? "User ID: " : "ID: "}{order.sellerId.name}
              </div>
            )}

            {/* 3. Email */}
            {settings?.showSellerName !== false && order.sellerId?.email && (
              <div style={{fontSize:10.5,color:"#64748b",marginTop:3,wordBreak:"break-all"}}>
                {order.sellerId.email}
              </div>
            )}
            
            {order.userId && order.userId?.name !== order.sellerId?.name && (
              <div style={{marginTop:6,fontSize:10.5,background:"#eff6ff",borderRadius:6,padding:"3px 7px",color:"#1d4ed8",display:"inline-block"}}>
                via: {order.userId?.fullName || order.userId?.name}
              </div>
            )}
          </div>
        )}

        {/* ORDER DETAILS */}
        <div style={{padding:"18px 22px"}}>
          <div style={{fontSize:9,fontWeight:800,color:"#94a3b8",letterSpacing:"0.1em",marginBottom:6,textTransform:"uppercase"}}>Order Details</div>
          {[
            ["Invoice No.", invNo],
            ["Order ID", "#" + (order._id?.slice(-8) || "—")],
            ["Date", fmtDate(order.createdAt)],
            order.distributorId && [
              "Distributor",
              order.distributorId?.fullName
                ? (settings?.showDistributorId !== false && order.distributorId?.name
                    ? `${order.distributorId.fullName} (${order.distributorId.name})`
                    : order.distributorId.fullName)
                : (settings?.showDistributorId !== false
                    ? (order.distributorId?.name || order.distributorFullName || order.distributorName || (typeof order.distributorId === "object" ? "—" : "—"))
                    : (order.distributorFullName || order.distributorName || "—"))
            ],
          ].filter(Boolean).map(([k,v])=>(
            <div key={k} style={{display:"flex",justifyContent:"space-between",gap:8,fontSize:11,marginBottom:5}}>
              <span style={{color:"#94a3b8",flexShrink:0}}>{k}</span>
              <span style={{fontWeight:700,color:"#1e293b",textAlign:"right",fontFamily:k.includes("No.")||k==="Order ID"?"monospace":"inherit",fontSize:k.includes("No.")?"10px":"11px"}}>{v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ITEMS TABLE */}
      <div style={{padding:"0 32px 24px"}}>
        <table style={{width:"100%",borderCollapse:"collapse",marginTop:24}}>
          <thead>
            <tr style={{background:headerBg}}>
              {["#","Item Description","Qty","Unit Price","Amount"].map((h,i)=>(
                <th key={h} style={{padding:"11px 14px",color:"#fff",fontWeight:700,fontSize:11,
                  textAlign:i===0?"center":i>=2?"right":"left",letterSpacing:"0.05em",whiteSpace:"nowrap"}}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {items.length===0?(
              <tr><td colSpan={5} style={{textAlign:"center",padding:28,color:"#94a3b8",fontSize:12}}>No items found</td></tr>
            ):items.map((item,i)=>{
              const qty=item.qty||item.quantity||1
              const price=item.price||0
              const disc=Number(item.sellerDiscount||0)
              const grossAmt=price*qty
              const amt=Math.max(0,grossAmt-disc)
              const name=item.title||item.name||item.productName||"Product"
              return (
                <tr key={i} style={{background:i%2===0?"#fff":tc?`${paperBg}cc`:"#f8fafc",borderBottom:`1px solid ${border}`}}>
                  <td style={{padding:"12px 14px",textAlign:"center",fontSize:12,color:"#94a3b8",fontWeight:600}}>{i+1}</td>
                  <td style={{padding:"12px 14px"}}>
                    <div style={{fontWeight:700,fontSize:13,color:"#1e293b"}}>{name}</div>
                    {item.description&&<div style={{fontSize:10,color:"#94a3b8",marginTop:2}}>{item.description}</div>}
                    {disc>0&&(
                      <div style={{fontSize:10,color:"#15803d",fontWeight:700,marginTop:2}}>
                        🏷️ Discount: −₹{fmt(disc)}
                      </div>
                    )}
                  </td>
                  <td style={{padding:"12px 14px",textAlign:"right",fontWeight:600,fontSize:13,color:"#475569"}}>{qty}</td>
                  <td style={{padding:"12px 14px",textAlign:"right",fontWeight:600,fontSize:13,color:"#475569"}}>₹{fmt(price)}</td>
                  <td style={{padding:"12px 14px",textAlign:"right",fontWeight:800,fontSize:14,color:"#1e293b"}}>
                    {disc>0 && <div style={{fontSize:10,color:"#94a3b8",textDecoration:"line-through",fontWeight:500}}>₹{fmt(grossAmt)}</div>}
                    ₹{fmt(amt)}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>

        {/* Total & Seller Discount / DRP Breakdown */}
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12,marginTop:8}}>
          {showDRPBox ? (
            <div style={{background:"#ecfdf5",border:"1px solid #a7f3d0",borderRadius:10,padding:"10px 14px",fontSize:11,color:"#065f46",minWidth:240}}>
              <div style={{fontWeight:800,fontSize:10,textTransform:"uppercase",letterSpacing:"0.06em",marginBottom:4}}>💵 Seller DRP Summary</div>
              <div>Base DRP: <strong>₹{fmt(order.drpGrossTotal || (netDRP + discountTotal))}</strong></div>
              {discountTotal>0 && <div style={{color:"#b45309"}}>Discount Cut: <strong>−₹{fmt(discountTotal)}</strong></div>}
              <div style={{borderTop:"1px dashed #6ee7b7",marginTop:4,paddingTop:4,fontWeight:900,color:"#047857"}}>
                Net DRP Credited: ₹{fmt(netDRP)}
              </div>
            </div>
          ) : <div />}

          <div style={{minWidth:280}}>
            {(subtotal!==total || discountTotal>0)&&(
              <div style={{display:"flex",justifyContent:"space-between",padding:"8px 14px",fontSize:13,color:"#64748b",borderTop:`1px solid ${border}`}}>
                <span>Subtotal</span><span style={{fontWeight:600}}>₹{fmt(subtotal)}</span>
              </div>
            )}
            {discountTotal>0&&(
              <div style={{display:"flex",justifyContent:"space-between",padding:"6px 14px",fontSize:13,color:"#15803d",fontWeight:700}}>
                <span>🏷️ Seller Discount</span><span>−₹{fmt(discountTotal)}</span>
              </div>
            )}
            <div style={{display:"flex",justifyContent:"space-between",padding:"13px 16px",background:headerBg,borderRadius:"0 0 10px 10px",marginTop:(subtotal===total && discountTotal===0)?1:0}}>
              <span style={{color:"#fff",fontWeight:800,fontSize:15}}>Total Amount</span>
              <span style={{color:"#fff",fontWeight:900,fontSize:18}}>₹{fmt(total)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* CUSTOM FIELDS — BOTTOM */}
      {customBottom.length>0&&(
        <div style={{padding:"0 32px 20px",display:"flex",gap:8,flexWrap:"wrap"}}>
          {customBottom.map((f,i)=>(
            <div key={i} style={{background:tc?`${accent}12`:"#faf5ff",borderRadius:8,padding:"8px 14px",
              border:`1px solid ${tc?.accent||"#ddd6fe"}40`,flex:"1 1 180px",minWidth:150}}>
              <div style={{fontSize:9,fontWeight:800,color:tc?.accent||"#7c3aed",letterSpacing:"0.08em",textTransform:"uppercase",marginBottom:3}}>{f.label}</div>
              <div style={{fontSize:13,fontWeight:700,color:"#1e293b"}}>{f.value}</div>
            </div>
          ))}
        </div>
      )}

      {/* Notes */}
      {((order.distributorNote&&order.distributorNoteVisible)||(order.adminNote&&order.adminNoteVisible))&&(
        <div style={{margin:"0 32px 20px",background:tc?`${accent}08`:"#f8fafc",borderRadius:10,padding:"14px 18px",border:`1px solid ${border}`}}>
          <div style={{fontSize:9,fontWeight:800,color:"#94a3b8",letterSpacing:"0.08em",marginBottom:8,textTransform:"uppercase"}}>Notes</div>
          {order.distributorNote&&order.distributorNoteVisible&&<div style={{fontSize:12,color:"#1d4ed8",marginBottom:4}}>📦 {order.distributorNote}</div>}
          {order.adminNote&&order.adminNoteVisible&&<div style={{fontSize:12,color:"#7c3aed"}}>👑 {order.adminNote}</div>}
        </div>
      )}

      {/* Rejection */}
      {order.status==="rejected"&&(
        <div style={{margin:"0 32px 20px",background:"#fef2f2",borderRadius:10,padding:"14px 18px",border:"1.5px solid #fca5a5"}}>
          <div style={{fontSize:11,fontWeight:700,color:"#dc2626",marginBottom:4}}>❌ CANCELLATION REASON</div>
          <div style={{fontSize:12,color:"#991b1b"}}>{order.distributorRejectedNote||order.adminNote||"Order was cancelled"}</div>
          {order.rejectedAt&&<div style={{fontSize:10,color:"#b91c1c",marginTop:4}}>On: {fmtDT(order.rejectedAt)}</div>}
        </div>
      )}

      {/* Terms */}
      {settings?.terms&&(
        <div style={{margin:"0 32px 20px",fontSize:10,color:"#94a3b8",lineHeight:1.8}}>
          <div style={{fontWeight:700,marginBottom:4,color:"#64748b"}}>Terms & Conditions:</div>
          {settings.terms}
        </div>
      )}

      {/* Footer */}
      <div style={{background:tc?`${accent}12`:"#f8fafc",borderTop:`1px solid ${border}`,padding:"16px 32px",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div style={{fontSize:13,color:tc?accent:"#64748b",fontStyle:"italic",fontWeight:tc?600:400}}>
          {tc?.wish?`${tc.wish} — `:""}{settings?.footer||"Thank you for your business!"}
        </div>
        <div style={{fontSize:9,color:"#94a3b8"}}>Generated: {fmtDT(new Date())}</div>
      </div>

      {/* Festive bottom banner */}
      {tc?.bottomBanner&&(
        <div style={{background:accent,padding:"7px 0",textAlign:"center",fontSize:18,letterSpacing:6,color:"#fff"}}>
          {tc.bottomBanner}
        </div>
      )}
    </div>
  )
}

/* ══════════════════════════════════════
   THERMAL INVOICE
══════════════════════════════════════ */
function ThermalInvoice({ order, settings, invNo, meta, thermalWidth, viewerRole }) {
  const items=order.items||[]
  const subtotal=Number(order.subtotal || items.reduce((s,i)=>s+(i.price||0)*(i.qty||i.quantity||1),0))
  const discountTotal=Number(order.discountTotal ?? items.reduce((s,i)=>s+Number(i.sellerDiscount||0),0))
  const total=order.total ?? Math.max(0, subtotal - discountTotal)
  const showDRPBox=["seller","super_ds","admin","semi_admin"].includes(viewerRole) && ((order.drpGrossTotal||0)>0 || discountTotal>0)
  const netDRP=Number(order.drpNetTotal ?? Math.max(0,(order.drpGrossTotal||0)-discountTotal))
  const w=thermalWidth==="58"?200:280
  const showBehalf=settings?.showBehalfInfo!==false
  const divider=<div style={{borderTop:"1px dashed #000",margin:"6px 0"}}/>
  return (
    <div style={{width:w,margin:"0 auto",background:"#fff",padding:"14px 10px",
      fontFamily:"'Courier New',monospace",fontSize:thermalWidth==="58"?10:11,
      color:"#000",boxShadow:"0 2px 12px rgba(0,0,0,0.15)",borderRadius:4}}>
      <div style={{textAlign:"center",marginBottom:8}}>
        {settings?.showLogo&&settings?.logo&&<img src={settings.logo} alt="logo" style={{height:36,marginBottom:4}}/>}
        <div style={{fontWeight:900,fontSize:thermalWidth==="58"?13:15,textTransform:"uppercase"}}>{settings?.companyName||"YOUR COMPANY"}</div>
        {settings?.tagline&&<div style={{fontSize:9}}>{settings.tagline}</div>}
        {settings?.address&&<div style={{fontSize:9}}>{settings.address}</div>}
        {settings?.phone&&<div style={{fontSize:9}}>Ph: {settings.phone}</div>}
        {settings?.gst&&<div style={{fontSize:9}}>GST: {settings.gst}</div>}
      </div>
      {divider}
      <div style={{textAlign:"center",fontWeight:900,fontSize:12,textTransform:"uppercase"}}>{meta.type}</div>
      <div style={{textAlign:"center",fontSize:9}}>#{invNo} | {fmtDate(order.createdAt)}</div>
      {divider}
      <div style={{textAlign:"center",fontWeight:700,fontSize:10,background:"#000",color:"#fff",padding:"2px 0",marginBottom:6}}>STATUS: {meta.badge}</div>
      {(settings?.customFields||[]).filter(f=>f.position==="top"||!f.position).map((f,i)=>(
        <div key={i} style={{fontSize:9,marginBottom:2}}><b>{f.label}:</b> {f.value}</div>
      ))}
      {divider}
      <div style={{fontWeight:700,fontSize:9,textDecoration:"underline"}}>BILL TO:</div>
      <div style={{fontWeight:800,fontSize:10}}>{order.customerFullName || order.userId?.fullName || order.customerName || "—"}</div>
      {order.userId?.name && order.userId.name !== (order.customerFullName || order.customerName) && (
        <div style={{fontSize:9,color:"#444",fontFamily:"monospace"}}>ID: {order.userId.name}</div>
      )}
      {order.phone&&<div style={{fontSize:9}}>Ph: {order.phone}</div>}
      {order.address&&<div style={{fontSize:9}}>Addr: {order.address}</div>}
      {showBehalf&&order.onBehalfOfId&&<>
        <div style={{fontSize:9,marginTop:2}}>FOR: {order.onBehalfOfFullName || order.onBehalfOfName} {order.onBehalfOfFullName && order.onBehalfOfFullName !== order.onBehalfOfName ? `(${order.onBehalfOfName})` : ''} ({order.onBehalfOfRole})</div>
        <div style={{fontSize:9}}>BY : {order.placedByFullName || order.placedByName} {order.placedByFullName && order.placedByFullName !== order.placedByName ? `(${order.placedByName})` : ''} ({order.placedByRole})</div>
      </>}
      {divider}
      <div style={{fontSize:9}}>
        {settings?.showSellerDetails !== false && (
          <div>
            Seller: {settings?.showSellerName !== false
              ? `${order.sellerId?.fullName || order.sellerId?.name || "—"}${order.sellerId?.name && order.sellerId?.fullName && settings?.showSellerId !== false ? ` (${order.sellerId.name})` : ""}`
              : (order.sellerId?.name ? `ID: ${order.sellerId.name}` : "—")
            }
          </div>
        )}
        {order.distributorId&&<div>Dist : {order.distributorId?.fullName || order.distributorId?.name} {order.distributorId?.name && order.distributorId?.fullName && settings?.showDistributorId !== false ? `(${order.distributorId.name})` : ''}</div>}
        <div>Order: #{order._id?.slice(-6)}</div>
      </div>
      {divider}
      <div style={{fontWeight:700,fontSize:9,textDecoration:"underline",marginBottom:4}}>ITEMS:</div>
      {items.map((item,i)=>{
        const qty=item.qty||item.quantity||1,price=item.price||0,disc=Number(item.sellerDiscount||0),amt=Math.max(0,price*qty-disc)
        const name=item.title||item.name||item.productName||"Product"
        return (
          <div key={i} style={{marginBottom:5,paddingBottom:5,borderBottom:"1px dotted #999"}}>
            <div style={{fontWeight:700,fontSize:9,wordBreak:"break-word"}}>{i+1}. {name}</div>
            <div style={{display:"flex",justifyContent:"space-between",fontSize:9,paddingLeft:10}}>
              <span>Qty:{qty} x Rs.{price}</span>
              <span style={{fontWeight:700}}>Rs.{amt.toFixed(2)}</span>
            </div>
            {disc>0&&<div style={{fontSize:8,paddingLeft:10,fontWeight:700}}>Disc: -Rs.{disc.toFixed(2)}</div>}
          </div>
        )
      })}
      {divider}
      {discountTotal>0&&(
        <>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:10}}>
            <span>SUBTOTAL</span><span>Rs.{subtotal.toFixed(2)}</span>
          </div>
          <div style={{display:"flex",justifyContent:"space-between",fontSize:10,fontWeight:700}}>
            <span>DISCOUNT</span><span>-Rs.{discountTotal.toFixed(2)}</span>
          </div>
        </>
      )}
      <div style={{display:"flex",justifyContent:"space-between",fontWeight:900,fontSize:14}}>
        <span>TOTAL</span><span>Rs.{total.toFixed(2)}</span>
      </div>
      {showDRPBox&&(
        <div style={{marginTop:4,borderTop:"1px dashed #000",paddingTop:4,fontSize:9,fontWeight:700}}>
          <div>DRP Base: Rs.{(order.drpGrossTotal||(netDRP+discountTotal)).toFixed(2)}</div>
          {discountTotal>0&&<div>Disc Cut: -Rs.{discountTotal.toFixed(2)}</div>}
          <div>Net DRP: Rs.{netDRP.toFixed(2)}</div>
        </div>
      )}
      {divider}
      {(settings?.customFields||[]).filter(f=>f.position==="bottom").map((f,i)=>(
        <div key={i} style={{fontSize:9,marginBottom:2}}><b>{f.label}:</b> {f.value}</div>
      ))}
      {order.status==="rejected"&&(
        <div style={{fontSize:9,fontWeight:700,textAlign:"center",marginTop:4}}>
          ** ORDER CANCELLED **
          <div style={{fontWeight:400}}>{order.distributorRejectedNote||order.adminNote||""}</div>
        </div>
      )}
      {divider}
      <div style={{textAlign:"center",fontSize:9}}>{settings?.footer||"Thank you!"}</div>
      {settings?.terms&&<div style={{textAlign:"center",fontSize:8,marginTop:4,color:"#555"}}>{settings.terms}</div>}
      <div style={{textAlign:"center",fontSize:8,marginTop:6,color:"#999"}}>{fmtDT(new Date())}</div>
      <div style={{textAlign:"center",marginTop:8,letterSpacing:2,fontSize:7}}>{"| | || ||| | || ||| || |"}</div>
      <div style={{textAlign:"center",fontSize:7}}>{(order._id||"").toUpperCase()}</div>
    </div>
  )
}

/* ══════════════════════════════════════
   THEME PICKER
══════════════════════════════════════ */
function ThemePicker({ selectedId, onSelect }) {
  const [openGroup, setOpenGroup] = useState(null)
  return (
    <div style={{background:"#1e293b",padding:"10px 14px",borderBottom:"1px solid #334155"}}>
      <div style={{fontSize:10,color:"#64748b",marginBottom:6,fontWeight:600}}>🎨 FESTIVE THEME SELECT KARO:</div>
      <div style={{display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
        <button onClick={()=>onSelect(null)}
          style={{padding:"5px 14px",borderRadius:8,border:`2px solid ${!selectedId?"#60a5fa":"#374151"}`,
            background:!selectedId?"#1d4ed8":"transparent",color:!selectedId?"#fff":"#94a3b8",
            fontWeight:700,fontSize:11,cursor:"pointer"}}>
          ◻️ Normal
        </button>
        {Object.entries(FESTIVAL_GROUPS).map(([key,group])=>{
          const isOpen=openGroup===key
          const isActive=group.themes.some(t=>t.id===selectedId)
          return (
            <div key={key} style={{position:"relative"}}>
              <button onClick={()=>setOpenGroup(isOpen?null:key)}
                style={{padding:"5px 12px",borderRadius:8,
                  border:`2px solid ${isActive?"#fbbf24":isOpen?"#60a5fa":"#374151"}`,
                  background:isActive?"#92400e":isOpen?"#1d4ed820":"transparent",
                  color:isActive?"#fbbf24":isOpen?"#60a5fa":"#94a3b8",
                  fontWeight:700,fontSize:11,cursor:"pointer",whiteSpace:"nowrap"}}>
                {group.label} {isOpen?"▲":"▼"}
              </button>
              {isOpen&&(
                <div style={{position:"absolute",top:"110%",left:0,zIndex:9999,
                  background:"#0f172a",border:"1px solid #1e293b",borderRadius:14,
                  padding:10,display:"grid",gridTemplateColumns:"1fr 1fr",gap:5,width:360,
                  boxShadow:"0 24px 80px rgba(0,0,0,0.7)"}}>
                  <div style={{gridColumn:"1/-1",fontSize:11,fontWeight:800,color:"#60a5fa",marginBottom:4,paddingBottom:6,borderBottom:"1px solid #1e293b"}}>
                    {group.label} — 10 Themes
                  </div>
                  {group.themes.map(theme=>{
                    const isSel=theme.id===selectedId
                    return (
                      <button key={theme.id}
                        onClick={()=>{onSelect(theme.id);setOpenGroup(null)}}
                        style={{padding:"9px 10px",borderRadius:10,
                          border:`2px solid ${isSel?"#fbbf24":"transparent"}`,
                          background:isSel?"#451a0380":`${theme.accent}18`,
                          cursor:"pointer",textAlign:"left"}}>
                        <div style={{display:"flex",alignItems:"center",gap:7}}>
                          <div style={{width:28,height:28,borderRadius:8,background:theme.gradient,
                            flexShrink:0,boxShadow:"0 2px 8px rgba(0,0,0,0.4)"}}/>
                          <div>
                            <div style={{fontSize:11,fontWeight:700,color:"#f1f5f9"}}>{theme.name}</div>
                            <div style={{fontSize:9,color:"#94a3b8",marginTop:1}}>{theme.wish}</div>
                          </div>
                        </div>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ══════════════════════════════════════
   MAIN MODAL
══════════════════════════════════════ */
export default function InvoiceModal({ order: initialOrder, onClose, viewerRole }) {
  const { user: authUser } = useAuth() || {}
  const resolvedRole = viewerRole || authUser?.role
  const [order, setOrder] = useState(initialOrder)
  const [settings,setSettings]=useState(null)
  const [loading,setLoading]=useState(true)
  const [printMode,setPrintMode]=useState("normal")
  const [thermalWidth,setThermalWidth]=useState("80")
  const [selectedThemeId,setSelectedThemeId]=useState(null)
  const [downloading,setDownloading]=useState(false)
  const printRef=useRef()
  const modalBoxRef=useRef()

  useEffect(() => {
    if (initialOrder?._id && (!initialOrder.distributorId?.name || !initialOrder.sellerId?.fullName)) {
      const token = localStorage.getItem("token")
      fetch(`${import.meta.env.VITE_API_URL}/api/invoice/${initialOrder._id}`, {
        headers: { Authorization: `Bearer ${token}` }
      })
        .then(r => r.json())
        .then(d => { if (d && d._id) setOrder(d) })
        .catch(() => {})
    } else {
      setOrder(initialOrder)
    }
  }, [initialOrder])

  useEffect(()=>{
    const load=async()=>{
      try {
        const token=localStorage.getItem("token")
        const res=await fetch(`${import.meta.env.VITE_API_URL}/api/invoice-settings`,{headers:{Authorization:`Bearer ${token}`}})
        const data=await res.json()
        setSettings(data)
      } catch {
        setSettings({companyName:"Your Company",footer:"Thank you!",themeColor:"#1e293b",showBehalfInfo:true,customFields:[]})
      } finally{setLoading(false)}
    }
    load()
  },[])

  /* ── Ultra-Reliable High-Resolution Canvas Snapshot Engine ── */
  const renderCleanCanvas = async () => {
    const node = printRef.current
    if (!node) return null

    // Target width: Normal A4 standard = 794px @ 96DPI, Thermal = 380px/480px
    const targetWidth = printMode === "thermal" ? (thermalWidth === "58" ? 340 : 420) : 794

    // Create an isolated sandbox container off-screen to avoid mobile screen zoom, viewport distortion, or CSS clipping
    const sandbox = document.createElement("div")
    sandbox.style.position = "fixed"
    sandbox.style.left = "-9999px"
    sandbox.style.top = "0"
    sandbox.style.width = targetWidth + "px"
    sandbox.style.zIndex = "-9999"
    sandbox.style.background = "#ffffff"
    sandbox.style.overflow = "visible"

    const clone = node.cloneNode(true)
    clone.style.width = targetWidth + "px"
    clone.style.maxWidth = "none"
    clone.style.minWidth = targetWidth + "px"
    clone.style.margin = "0"
    clone.style.boxShadow = "none"
    clone.style.borderRadius = "0"
    clone.style.transform = "none"

    sandbox.appendChild(clone)
    document.body.appendChild(sandbox)

    try {
      // Brief pause to ensure fonts and layout engine have settled
      await new Promise(r => setTimeout(r, 150))

      const neededHeight = Math.ceil(clone.scrollHeight || clone.offsetHeight || 1000)

      const canvas = await html2canvas(clone, {
        scale: 2.5, // 300 DPI high clarity, ultra crisp text on mobile & retina
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        width: targetWidth,
        height: neededHeight,
        windowWidth: targetWidth,
        windowHeight: neededHeight,
        scrollX: 0,
        scrollY: 0,
      })

      return { canvas, targetWidth, neededHeight }
    } finally {
      if (document.body.contains(sandbox)) {
        document.body.removeChild(sandbox)
      }
    }
  }

  /* ── 1. PDF Download ── */
  const handleDownloadPdf = async () => {
    if (downloading) return
    setDownloading(true)

    try {
      const res = await renderCleanCanvas()
      if (!res?.canvas) throw new Error("Canvas render failed")

      const { canvas } = res
      const imgData = canvas.toDataURL("image/png", 1.0)

      const pdfWidthMm = printMode === "thermal" ? (thermalWidth === "58" ? 58 : 80) : 210
      const pxToMm = pdfWidthMm / canvas.width
      const pdfHeightMm = canvas.height * pxToMm

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: [pdfWidthMm, Math.max(pdfHeightMm, 50)],
      })
      pdf.addImage(imgData, "PNG", 0, 0, pdfWidthMm, pdfHeightMm)

      const fileName = `Invoice-${getInvNo(order._id, order.status)}.pdf`

      if (window.AndroidDownload && typeof window.AndroidDownload.saveBase64Pdf === "function") {
        const base64 = pdf.output("datauristring").split(",")[1]
        window.AndroidDownload.saveBase64Pdf(base64, fileName)
      } else {
        pdf.save(fileName)
      }
    } catch (err) {
      console.error("❌ PDF download error:", err)
      alert("PDF download mein dikkat aayi. Image format download try kar rahe hain...")
      handleDownloadImage()
    } finally {
      setDownloading(false)
    }
  }

  /* ── 2. HD Image Download (Mobile 100% Reliable) ── */
  const handleDownloadImage = async () => {
    if (downloading) return
    setDownloading(true)

    try {
      const res = await renderCleanCanvas()
      if (!res?.canvas) throw new Error("Canvas render failed")

      const fileName = `Invoice-${getInvNo(order._id, order.status)}.png`

      res.canvas.toBlob((blob) => {
        if (!blob) {
          const imgData = res.canvas.toDataURL("image/png", 1.0)
          const a = document.createElement("a")
          a.href = imgData
          a.download = fileName
          document.body.appendChild(a)
          a.click()
          document.body.removeChild(a)
          return
        }

        const url = URL.createObjectURL(blob)
        const a = document.createElement("a")
        a.href = url
        a.download = fileName
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
        setTimeout(() => URL.revokeObjectURL(url), 2000)
      }, "image/png", 1.0)
    } catch (err) {
      console.error("❌ Image download error:", err)
      alert("Image generate karne mein dikkat aayi, kripya screenshot lein ya dobara try karein.")
    } finally {
      setDownloading(false)
    }
  }

  const handlePrint = () => {
    window.print()
  }

  if (!order) return null
  const meta = STATUS_META[order.status] || STATUS_META.pending
  const invNo = getInvNo(order._id, order.status)
  const activeTheme = selectedThemeId ? getThemeById(selectedThemeId) : null

  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.82)",zIndex:9999,
      display:"flex",alignItems:"flex-start",justifyContent:"center",padding:12,overflowY:"auto"}}
      onClick={e=>{if(e.target===e.currentTarget)onClose()}}>

      <div ref={modalBoxRef} style={{width:"100%",maxWidth:printMode==="thermal"?480:900,
        background:"#0f172a",borderRadius:20,overflow:"hidden",boxShadow:"0 40px 100px rgba(0,0,0,0.7)"}}>

        {/* TOOLBAR */}
        <div style={{background:"#1e293b",padding:"12px 18px",display:"flex",alignItems:"center",gap:10,flexWrap:"wrap"}}>
          <div>
            <div style={{color:"#fff",fontWeight:800,fontSize:13}}>{meta.type}</div>
            <div style={{color:"#94a3b8",fontSize:10,fontFamily:"monospace"}}>#{invNo}</div>
          </div>
          <div style={{display:"flex",gap:3,background:"#0f172a",borderRadius:8,padding:3}}>
            {[{k:"normal",l:"📄 A4"},{k:"thermal",l:"🖨️ Thermal"}].map(m=>(
              <button key={m.k} onClick={()=>setPrintMode(m.k)}
                style={{padding:"5px 12px",borderRadius:6,border:"none",cursor:"pointer",fontSize:11,fontWeight:700,
                  background:printMode===m.k?"#3b82f6":"transparent",color:printMode===m.k?"#fff":"#94a3b8"}}>
                {m.l}
              </button>
            ))}
          </div>
          {printMode==="thermal"&&(
            <div style={{display:"flex",gap:3,background:"#0f172a",borderRadius:8,padding:3}}>
              {["58","80"].map(w=>(
                <button key={w} onClick={()=>setThermalWidth(w)}
                  style={{padding:"5px 10px",borderRadius:6,border:"none",cursor:"pointer",fontSize:11,fontWeight:700,
                    background:thermalWidth===w?"#f59e0b":"transparent",color:thermalWidth===w?"#000":"#94a3b8"}}>
                  {w}mm
                </button>
              ))}
            </div>
          )}
          <div style={{marginLeft:"auto",display:"flex",gap:6,flexWrap:"wrap",alignItems:"center"}}>
            {!loading&&(
              <>
                <button onClick={handleDownloadPdf} disabled={downloading}
                  style={{padding:"7px 14px",borderRadius:9,border:"none",
                    background:downloading?"#94a3b8":"#16a34a",
                    color:"#fff",fontWeight:700,fontSize:12,cursor:downloading?"not-allowed":"pointer"}}>
                  {downloading?"⏳ Generating...":"📄 PDF"}
                </button>
                <button onClick={handleDownloadImage} disabled={downloading}
                  style={{padding:"7px 14px",borderRadius:9,border:"none",
                    background:downloading?"#94a3b8":"#0284c7",
                    color:"#fff",fontWeight:700,fontSize:12,cursor:downloading?"not-allowed":"pointer"}}>
                  🖼️ HD Image
                </button>
                <button onClick={handlePrint}
                  style={{padding:"7px 14px",borderRadius:9,border:"none",background:"#3b82f6",
                    color:"#fff",fontWeight:700,fontSize:12,cursor:"pointer"}}>
                  🖨️ Print
                </button>
              </>
            )}
            <button onClick={onClose}
              style={{padding:"7px 14px",borderRadius:9,border:"none",background:"#374151",
                color:"#9ca3af",fontWeight:700,fontSize:12,cursor:"pointer"}}>✕</button>
          </div>
        </div>

        {/* THEME PICKER — A4 only */}
        {printMode==="normal"&&<ThemePicker selectedId={selectedThemeId} onSelect={setSelectedThemeId}/>}

        {/* Active theme strip */}
        {activeTheme&&printMode==="normal"&&(
          <div style={{background:activeTheme.accent,padding:"5px 18px",textAlign:"center",fontSize:11,fontWeight:800,color:"#fff",letterSpacing:1}}>
            {activeTheme.wish} &nbsp;—&nbsp; {activeTheme.name} Theme
          </div>
        )}
        {printMode==="thermal"&&(
          <div style={{background:"#f59e0b",padding:"4px 18px",textAlign:"center",fontSize:11,fontWeight:700,color:"#000"}}>
            🖨️ Thermal {thermalWidth}mm Preview
          </div>
        )}

        {/* INVOICE */}
        <div style={{padding:16,background:"#f1f5f9",overflowX:"auto",WebkitOverflowScrolling:"touch"}}>
          {loading?(
            <div style={{textAlign:"center",padding:60,color:"#64748b"}}>Loading invoice...</div>
          ):(
            <div ref={printRef} id="invoice-print-area">
              {printMode==="normal"?(
                <NormalInvoice order={order} settings={settings} theme={activeTheme} invNo={invNo} meta={meta} viewerRole={resolvedRole}/>
              ):(
                <ThermalInvoice order={order} settings={settings} invNo={invNo} meta={meta} thermalWidth={thermalWidth} viewerRole={resolvedRole}/>
              )}
            </div>
          )}
        </div>

        {/* ⭐ PRINT CSS — sirf invoice print ho, baaki poora page (modal chrome,
            toolbar, theme picker, background overlay) print mein hide ho jaye.
            Colors bhi force karo taake mobile/desktop dono print mein sahi dikhein. */}
        <style>{`
          @media print {
            body * { visibility: hidden !important; }
            #invoice-print-area, #invoice-print-area * { visibility: visible !important; }
            #invoice-print-area {
              position: absolute !important;
              left: 0 !important; top: 0 !important;
              width: 100% !important;
              margin: 0 !important; padding: 0 !important;
            }
            * {
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
              color-adjust: exact !important;
            }
            @page {
              size: ${printMode==="thermal" ? `${thermalWidth}mm auto` : "A4"};
              margin: ${printMode==="thermal" ? "2mm" : "10mm"};
            }
          }
        `}</style>
      </div>
    </div>
  )
}
