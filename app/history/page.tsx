import { HistoryBrowser } from '@/components/history/HistoryBrowser'

export default function HistoryPage() {
  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100">
      <div className="max-w-5xl mx-auto py-12 px-6">
        <HistoryBrowser />
      </div>
    </main>
  )
}
