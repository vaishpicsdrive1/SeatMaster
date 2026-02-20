const base =
  import.meta.env.VITE_SHEETS_API_BASE ||
  "https://script.google.com/macros/s/AKfycbxJBlA8HRdggQ51FOKRNBc35P8w-kqYvXNFhIBDLphkvdCDfyU8yeBR_M-NmFufbkVT/exec"

const STORAGE_KEY = "bucksseat_latest_report_by_location"
const FRANCHISES_KEY = "bucksseat_franchises"

function getLatestFromLocal(location) {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (!raw) return { data: null, error: null }
  try {
    const obj = JSON.parse(raw)
    const entry = obj && location ? obj[location] : null
    if (!entry) return { data: null, error: null }
    return { data: entry, error: null }
  } catch {
    return { data: null, error: new Error("parse") }
  }
}

async function getLatestFromSheets(location) {
  try {
    const url = location
      ? `${base}?route=latest&location=${encodeURIComponent(location)}`
      : `${base}?route=latest`
    const res = await fetch(url, { headers: { Accept: "application/json" } })
    if (!res.ok) return getLatestFromLocal(location)
    const json = await res.json()
    if (!json || !json.status || !json.created_at)
      return getLatestFromLocal(location)
    return {
      data: {
        status: json.status,
        created_at: json.created_at,
        chargingPorts:
          typeof json.chargingPorts === "number" ? json.chargingPorts : undefined,
        location: json.location || location || "Unknown store",
      },
      error: null,
    }
  } catch {
    return getLatestFromLocal(location)
  }
}

function submitToLocal(status, chargingPorts, location) {
  const created_at = new Date().toISOString()
  const raw = localStorage.getItem(STORAGE_KEY)
  const current = raw ? JSON.parse(raw) : {}
  const key = location || "Default store"
  current[key] = { status, chargingPorts, created_at, location: key }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(current))
  return { error: null, created_at, chargingPorts, location: key }
}

async function submitToSheets(status, chargingPorts, location) {
  try {
    const res = await fetch(`${base}?route=report`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, chargingPorts, location }),
    })
    if (!res.ok) return submitToLocal(status, chargingPorts, location)
    return submitToLocal(status, chargingPorts, location)
  } catch {
    return submitToLocal(status, chargingPorts, location)
  }
}

function registerFranchiseToLocal(payload) {
  const raw = localStorage.getItem(FRANCHISES_KEY)
  const current = raw ? JSON.parse(raw) : []
  const created_at = new Date().toISOString()
  const entry = { ...payload, created_at }
  current.push(entry)
  localStorage.setItem(FRANCHISES_KEY, JSON.stringify(current))
  return { error: null }
}

async function registerFranchiseToSheets(payload) {
  try {
    const res = await fetch(`${base}?route=register-franchise`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    })
    if (!res.ok) return registerFranchiseToLocal(payload)
    return registerFranchiseToLocal(payload)
  } catch {
    return registerFranchiseToLocal(payload)
  }
}

export async function getLatest(location) {
  if (base) {
    return getLatestFromSheets(location)
  }
  return getLatestFromLocal(location)
}

export async function submitReport(status, chargingPorts, location) {
  if (base) {
    return submitToSheets(status, chargingPorts, location)
  }
  return submitToLocal(status, chargingPorts, location)
}

export async function registerFranchise(payload) {
  if (base) {
    return registerFranchiseToSheets(payload)
  }
  return registerFranchiseToLocal(payload)
}

function getLocalTableCodes() {
  const raw = localStorage.getItem("bucksseat_valid_table_codes_by_location")
  if (raw) {
    try {
      return JSON.parse(raw)
    } catch {
      return null
    }
  }
  const seed = {
    "Main Street Starbucks": ["A1", "A2", "B1", "B2"],
    "Mall Starbucks": ["C1", "C2", "D1", "D2"],
  }
  localStorage.setItem(
    "bucksseat_valid_table_codes_by_location",
    JSON.stringify(seed)
  )
  return seed
}

export async function validateTableCode(code, location) {
  if (!code) return { valid: false }
  if (base) {
    try {
      const url = location
        ? `${base}?route=validate-table&code=${encodeURIComponent(
            code
          )}&location=${encodeURIComponent(location)}`
        : `${base}?route=validate-table&code=${encodeURIComponent(code)}`
      const res = await fetch(url, { headers: { Accept: "application/json" } })
      if (res.ok) {
        const json = await res.json()
        return { valid: !!json?.valid }
      }
    } catch {}
  }
  const map = getLocalTableCodes()
  const list = map && location ? map[location] : null
  if (Array.isArray(list)) {
    return { valid: list.includes(String(code).trim()) }
  }
  return { valid: false }
}

export async function placeOrder(tableCode, orderText, location) {
  if (base) {
    try {
      const res = await fetch(`${base}?route=order`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tableCode, orderText, location }),
      })
      if (res.ok) return { error: null }
    } catch {}
  }
  const raw = localStorage.getItem("bucksseat_orders_by_location")
  const current = raw ? JSON.parse(raw) : {}
  const key = location || "Default store"
  const list = Array.isArray(current[key]) ? current[key] : []
  list.push({
    tableCode,
    orderText,
    created_at: new Date().toISOString(),
  })
  current[key] = list
  localStorage.setItem("bucksseat_orders_by_location", JSON.stringify(current))
  return { error: null }
}
