import { useState } from "react"
import { collectSecurityTelemetry } from "../utils/deviceTelemetry"

export default function TermsSecurityBox({
  value,
  onChange,
  isDark = false,
  contextLabel = "Order / ID Request",
}) {
  const [capturing, setCapturing] = useState(false)
  const [showTerms, setShowTerms] = useState(false)
  const accepted = Boolean(value?.termsAccepted)

  const handleToggle = async (checked) => {
    if (!checked) {
      onChange?.(null)
      return
    }
    setCapturing(true)
    try {
      const telemetry = await collectSecurityTelemetry({ termsAccepted: true, askLocation: true })
      onChange?.(telemetry)
    } finally {
      setCapturing(false)
    }
  }

  return (
    <div
      className={`rounded-xl border p-3 text-left transition-colors ${
        accepted
          ? isDark
            ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-100"
            : "bg-emerald-50 border-emerald-300 text-stone-800"
          : isDark
            ? "bg-white/[0.03] border-white/15 text-stone-200"
            : "bg-stone-50 border-stone-200 text-stone-800"
      }`}
    >
      <label className="flex items-start gap-2.5 cursor-pointer select-none">
        <input
          type="checkbox"
          checked={accepted}
          disabled={capturing}
          onChange={(e) => handleToggle(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded accent-emerald-600 cursor-pointer shrink-0"
        />
        <div className="text-[11.5px] leading-snug flex-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-bold">
            I accept EDUCA VEDA Security Terms &amp; Conditions ({contextLabel})
          </span>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault()
              setShowTerms((v) => !v)
            }}
            className="text-[10.5px] underline font-semibold text-sky-500 hover:text-sky-400 cursor-pointer"
          >
            {showTerms ? "Hide Terms" : "Read Terms"}
          </button>
        </div>
      </label>

      {capturing && (
        <div className="mt-1.5 text-[10.5px] font-semibold text-amber-500 animate-pulse">
          Accepting Terms...
        </div>
      )}

      {showTerms && (
        <div
          className={`mt-2 p-2.5 rounded-lg border text-[10.5px] leading-relaxed space-y-1.5 ${
            isDark ? "bg-black/40 border-white/10 text-stone-300" : "bg-white border-stone-200 text-stone-600"
          }`}
        >
          <div>
            Safety &amp; audit verification ke liye aapka Phone/Device Model, Live Location (GPS) aur IP timestamp record hoga.
          </div>
          <div>
            1. Fraud prevention aur genuine member verification ke liye order ya ID creation/request ke waqt aapke device model, IP address aur location coordinates secure audit log me save kiye jate hain.
            <br />
            2. Galat/fake identity ya unauthorized access detect hone par Admin account block ya reject kar sakta hai.
          </div>

          {accepted && !capturing && value && (
            <div
              className={`pt-2 border-t font-mono flex flex-wrap items-center justify-between gap-2 ${
                isDark ? "border-white/10 text-stone-300" : "border-emerald-200 text-stone-700"
              }`}
            >
              <div className="space-y-0.5 min-w-0">
                <div>
                  Phone: <b className={isDark ? "text-sky-300" : "text-sky-700"}>{value.deviceLabel || value.deviceModel}</b>
                </div>
                <div>
                  Location:{" "}
                  {value.locationLabel ? (
                    <>
                      <b className={isDark ? "text-emerald-300" : "text-emerald-700"}>{value.locationLabel}</b>
                      {value.mapUrl && (
                        <a
                          href={value.mapUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="ml-1.5 underline text-sky-500 font-bold"
                        >
                          Map
                        </a>
                      )}
                    </>
                  ) : (
                    <span className="text-amber-500 font-semibold">
                      GPS {value.permissionStatus === "denied" ? "Denied (IP Geo Logged)" : "Unavailable (IP Geo Logged)"}
                    </span>
                  )}
                </div>
              </div>

              {!value.latitude && (
                <button
                  type="button"
                  onClick={() => handleToggle(true)}
                  className="px-2 py-1 rounded-md bg-sky-500/15 border border-sky-500/30 text-sky-500 font-bold text-[10px] cursor-pointer shrink-0"
                >
                  Retry GPS
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
