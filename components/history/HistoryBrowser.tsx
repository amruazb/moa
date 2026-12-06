'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { duplicateHistoryEntry, removeHistoryEntry } from '@/lib/history/record'
import { historyStorageMode, listHistory } from '@/lib/history/storage'
import { HISTORY_DOCUMENT_TYPES, documentTypeLabel, type HistoryEntry } from '@/lib/history/types'

function formatWhen(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return iso
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function HistoryBrowser() {
  const router = useRouter()
  const [entries, setEntries] = useState<HistoryEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState('all')
  const [message, setMessage] = useState<string | null>(null)

  const refresh = async () => {
    setLoading(true)
    try {
      setEntries(await listHistory())
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void refresh()
  }, [])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return entries.filter((entry) => {
      if (typeFilter !== 'all' && entry.documentType !== typeFilter) return false
      if (!q) return true
      return (
        entry.title.toLowerCase().includes(q) ||
        documentTypeLabel(entry.documentType).toLowerCase().includes(q)
      )
    })
  }, [entries, query, typeFilter])

  const openEntry = (entry: HistoryEntry, download: boolean) => {
    const route = entry.route || '/tool'
    const params = new URLSearchParams({ history: entry.id })
    if (download) params.set('download', '1')
    router.push(`${route}?${params.toString()}`)
  }

  const onDuplicate = async (entry: HistoryEntry) => {
    const copy = await duplicateHistoryEntry(entry.id)
    if (!copy) {
      setMessage('Could not duplicate that entry.')
      return
    }
    setMessage(`Duplicated “${entry.title}”.`)
    await refresh()
  }

  const onDelete = async (entry: HistoryEntry) => {
    if (!window.confirm(`Delete “${entry.title}” from history? This cannot be undone.`)) return
    await removeHistoryEntry(entry.id)
    setMessage(`Deleted “${entry.title}”.`)
    await refresh()
  }

  const mode = historyStorageMode()

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-700">
            ← Back to Home
          </Link>
          <h1 className="mt-2 text-3xl font-extrabold text-gray-900">Document history</h1>
          <p className="mt-1 text-gray-600">
            Every generated POA, MOA, letter, CV, label, and letterhead is kept here so you can reopen, download, duplicate, or delete it.
          </p>
          <p className="mt-2 text-xs text-gray-500">
            Storage: {mode === 'supabase+indexeddb' ? 'Supabase, with a local copy' : 'This browser (IndexedDB). Add Supabase keys to sync the SQL table.'}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search by title or company"
          className="flex-1 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        <select
          value={typeFilter}
          onChange={(event) => setTypeFilter(event.target.value)}
          className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
        >
          <option value="all">All document types</option>
          {HISTORY_DOCUMENT_TYPES.map((item) => (
            <option key={item.id} value={item.id}>
              {item.label}
            </option>
          ))}
        </select>
      </div>

      {message && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-800">{message}</div>
      )}

      {loading ? (
        <p className="text-sm text-gray-500">Loading history…</p>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-dashed border-gray-300 bg-white p-10 text-center text-gray-500">
          {entries.length === 0
            ? 'No documents yet. Generate or download a document and it will show up here.'
            : 'No entries match that search.'}
        </div>
      ) : (
        <ul className="space-y-3">
          {visible.map((entry) => (
            <li
              key={entry.id}
              className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-700">
                    {documentTypeLabel(entry.documentType)}
                  </span>
                  <h2 className="truncate text-base font-semibold text-gray-900">{entry.title}</h2>
                </div>
                <p className="mt-1 text-xs text-gray-500">
                  Created {formatWhen(entry.createdAt)}
                  {entry.updatedAt !== entry.createdAt ? ` · Updated ${formatWhen(entry.updatedAt)}` : ''}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => openEntry(entry, false)}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-blue-700"
                >
                  Open
                </button>
                <button
                  type="button"
                  onClick={() => openEntry(entry, true)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  Download again
                </button>
                <button
                  type="button"
                  onClick={() => void onDuplicate(entry)}
                  className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-800 hover:bg-gray-50"
                >
                  Duplicate
                </button>
                <button
                  type="button"
                  onClick={() => void onDelete(entry)}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
