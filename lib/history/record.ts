import { useFormattingStore } from '@/store/formattingStore'
import { deleteHistoryEntry, getHistoryEntry, saveHistoryEntry } from './storage'
import type { HistoryDocumentType, HistoryEntry } from './types'
import { HISTORY_DOCUMENT_TYPES } from './types'

const ACTIVE_KEY = 'moa_history_active'

interface ActiveHistory {
  id: string
  documentType: HistoryDocumentType
}

export function clearActiveHistory() {
  if (typeof window === 'undefined') return
  sessionStorage.removeItem(ACTIVE_KEY)
}

export function setActiveHistory(id: string, documentType: HistoryDocumentType) {
  if (typeof window === 'undefined') return
  const active: ActiveHistory = { id, documentType }
  sessionStorage.setItem(ACTIVE_KEY, JSON.stringify(active))
}

function readActive(): ActiveHistory | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = sessionStorage.getItem(ACTIVE_KEY)
    return raw ? (JSON.parse(raw) as ActiveHistory) : null
  } catch {
    return null
  }
}

export function snapshotForm(form: unknown, extra?: Record<string, unknown>) {
  return {
    form,
    formatting: useFormattingStore.getState().settings,
    ...extra,
  }
}

export function titleFromData(data: unknown, documentLabel: string): string {
  const names: string[] = []
  const consider = (value: unknown) => {
    if (typeof value !== 'string') return
    const text = value.trim()
    if (text.length < 2 || text.length > 140) return
    if (!names.includes(text)) names.push(text)
  }
  const visit = (node: unknown, depth: number) => {
    if (!node || depth > 5 || names.length >= 3) return
    if (Array.isArray(node)) {
      node.slice(0, 8).forEach((item) => visit(item, depth + 1))
      return
    }
    if (typeof node !== 'object') return
    const record = node as Record<string, unknown>
    for (const key of ['companyName', 'employeeName', 'name', 'nameEn', 'company']) {
      const value = record[key]
      if (value && typeof value === 'object') {
        const inner = value as Record<string, unknown>
        consider(inner.name)
        consider(inner.nameEn)
        consider(inner.companyName)
      } else {
        consider(value)
      }
    }
    if (depth < 3) {
      for (const value of Object.values(record)) {
        if (value && typeof value === 'object') visit(value, depth + 1)
      }
    }
  }
  const root = (data as { form?: unknown } | null)?.form ?? data
  visit(root, 0)
  const who = names.slice(0, 2).join(' & ')
  return who ? `${who} — ${documentLabel}` : documentLabel
}

export async function recordGeneratedDocument(input: {
  documentType: HistoryDocumentType
  title: string
  route?: string
  data: unknown
}): Promise<HistoryEntry | null> {
  if (typeof window === 'undefined') return null
  try {
    const now = new Date().toISOString()
    const route =
      input.route ||
      (typeof window !== 'undefined' ? window.location.pathname : '') ||
      HISTORY_DOCUMENT_TYPES.find((item) => item.id === input.documentType)?.route ||
      '/'
    const active = readActive()
    if (active && active.documentType === input.documentType) {
      const existing = await getHistoryEntry(active.id)
      if (existing) {
        const updated: HistoryEntry = {
          ...existing,
          title: input.title || existing.title,
          route,
          data: input.data,
          updatedAt: now,
        }
        await saveHistoryEntry(updated)
        return updated
      }
    }
    const created: HistoryEntry = {
      id: crypto.randomUUID(),
      documentType: input.documentType,
      title: input.title,
      route,
      data: input.data,
      createdAt: now,
      updatedAt: now,
    }
    await saveHistoryEntry(created)
    setActiveHistory(created.id, created.documentType)
    return created
  } catch (error) {
    console.error('Failed to save document history', error)
    return null
  }
}

export async function duplicateHistoryEntry(id: string): Promise<HistoryEntry | null> {
  const existing = await getHistoryEntry(id)
  if (!existing) return null
  const now = new Date().toISOString()
  const copy: HistoryEntry = {
    ...existing,
    id: crypto.randomUUID(),
    title: existing.title.startsWith('Copy of ') ? existing.title : `Copy of ${existing.title}`,
    createdAt: now,
    updatedAt: now,
  }
  await saveHistoryEntry(copy)
  return copy
}

export async function removeHistoryEntry(id: string): Promise<void> {
  await deleteHistoryEntry(id)
  const active = readActive()
  if (active?.id === id) clearActiveHistory()
}

const downloadListeners = new Set<() => void>()

export function subscribeHistoryAutodownload(listener: () => void) {
  downloadListeners.add(listener)
  return () => {
    downloadListeners.delete(listener)
  }
}

function fireHistoryAutodownload() {
  window.setTimeout(() => {
    downloadListeners.forEach((listener) => {
      try {
        listener()
      } catch (error) {
        console.error(error)
      }
    })
  }, 800)
}

export async function consumeHistoryQuery(documentType: HistoryDocumentType): Promise<HistoryEntry | null> {
  if (typeof window === 'undefined') return null
  const params = new URLSearchParams(window.location.search)
  const id = params.get('history')
  if (!id) {
    clearActiveHistory()
    return null
  }
  const entry = await getHistoryEntry(id)
  if (!entry || entry.documentType !== documentType) return null
  setActiveHistory(entry.id, entry.documentType)
  if (params.get('download') === '1') fireHistoryAutodownload()
  return entry
}
