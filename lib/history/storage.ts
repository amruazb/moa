import { isSupabaseConfigured, supabase } from '@/lib/supabase/client'
import type { HistoryEntry, HistoryDocumentType } from './types'

const DB_NAME = 'moa-document-history'
const STORE = 'entries'
const DB_VERSION = 1

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE, { keyPath: 'id' })
      }
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

function idbRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

async function idbList(): Promise<HistoryEntry[]> {
  const db = await openDb()
  const rows = await idbRequest(db.transaction(STORE, 'readonly').objectStore(STORE).getAll())
  return (rows as HistoryEntry[]) || []
}

async function idbPut(entry: HistoryEntry): Promise<void> {
  const db = await openDb()
  await idbRequest(db.transaction(STORE, 'readwrite').objectStore(STORE).put(entry))
}

async function idbDelete(id: string): Promise<void> {
  const db = await openDb()
  await idbRequest(db.transaction(STORE, 'readwrite').objectStore(STORE).delete(id))
}

function fromRow(row: Record<string, unknown>): HistoryEntry {
  return {
    id: String(row.id),
    documentType: row.document_type as HistoryDocumentType,
    title: String(row.title ?? ''),
    route: String(row.route ?? '/'),
    data: row.data,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  }
}

function toRow(entry: HistoryEntry) {
  return {
    id: entry.id,
    document_type: entry.documentType,
    title: entry.title,
    route: entry.route,
    data: entry.data,
    created_at: entry.createdAt,
    updated_at: entry.updatedAt,
  }
}

async function supabaseList(): Promise<HistoryEntry[] | null> {
  if (!isSupabaseConfigured) return null
  const { data, error } = await supabase
    .from('document_history')
    .select('*')
    .order('updated_at', { ascending: false })
  if (error || !data) {
    console.warn('Document history: Supabase list failed, using local history.', error?.message)
    return null
  }
  return (data as Record<string, unknown>[]).map(fromRow)
}

async function supabaseUpsert(entry: HistoryEntry): Promise<void> {
  if (!isSupabaseConfigured) return
  const { error } = await supabase.from('document_history').upsert(toRow(entry))
  if (error) console.warn('Document history: Supabase save failed.', error.message)
}

async function supabaseDelete(id: string): Promise<void> {
  if (!isSupabaseConfigured) return
  const { error } = await supabase.from('document_history').delete().eq('id', id)
  if (error) console.warn('Document history: Supabase delete failed.', error.message)
}

function newer(a: HistoryEntry, b: HistoryEntry): HistoryEntry {
  return a.updatedAt >= b.updatedAt ? a : b
}

export async function listHistory(): Promise<HistoryEntry[]> {
  const local = await idbList().catch(() => [] as HistoryEntry[])
  const remote = await supabaseList()
  const merged = new Map<string, HistoryEntry>()
  for (const entry of local) merged.set(entry.id, entry)
  if (remote) {
    for (const entry of remote) {
      const existing = merged.get(entry.id)
      merged.set(entry.id, existing ? newer(existing, entry) : entry)
    }
  }
  return [...merged.values()].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))
}

export async function getHistoryEntry(id: string): Promise<HistoryEntry | null> {
  const db = await openDb()
  const local = (await idbRequest(db.transaction(STORE, 'readonly').objectStore(STORE).get(id))) as HistoryEntry | undefined
  if (local) return local
  if (!isSupabaseConfigured) return null
  const { data, error } = await supabase.from('document_history').select('*').eq('id', id).maybeSingle()
  if (error || !data) return null
  const entry = fromRow(data as Record<string, unknown>)
  await idbPut(entry)
  return entry
}

export async function saveHistoryEntry(entry: HistoryEntry): Promise<void> {
  await idbPut(entry)
  await supabaseUpsert(entry)
}

export async function deleteHistoryEntry(id: string): Promise<void> {
  await idbDelete(id)
  await supabaseDelete(id)
}

export function historyStorageMode(): 'supabase+indexeddb' | 'indexeddb' {
  return isSupabaseConfigured ? 'supabase+indexeddb' : 'indexeddb'
}
