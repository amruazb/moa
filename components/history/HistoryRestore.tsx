'use client'

import { useEffect, useRef } from 'react'
import { consumeHistoryQuery, subscribeHistoryAutodownload } from '@/lib/history/record'
import type { HistoryDocumentType } from '@/lib/history/types'
import { useFormattingStore } from '@/store/formattingStore'

export function applyHistoryFormatting(data: unknown) {
  const formatting = (data as { formatting?: Record<string, unknown> } | null)?.formatting
  if (formatting && typeof formatting === 'object') {
    useFormattingStore.getState().setSettings(formatting as never)
  }
}

export function HistoryRestore({
  documentType,
  onRestore,
}: {
  documentType: HistoryDocumentType
  onRestore: (data: unknown) => void
}) {
  const onRestoreRef = useRef(onRestore)
  onRestoreRef.current = onRestore

  useEffect(() => {
    let cancelled = false
    void consumeHistoryQuery(documentType).then((entry) => {
      if (cancelled || !entry) return
      applyHistoryFormatting(entry.data)
      onRestoreRef.current(entry.data)
    })
    return () => {
      cancelled = true
    }
  }, [documentType])

  return null
}

export function useHistoryAutodownload(download: () => void) {
  const downloadRef = useRef(download)
  downloadRef.current = download
  useEffect(() => subscribeHistoryAutodownload(() => downloadRef.current()), [])
}
