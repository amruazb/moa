export const HISTORY_DOCUMENT_TYPES = [
  { id: 'poa', label: 'POA', route: '/poa' },
  { id: 'poa-vehicle', label: 'POA Vehicle', route: '/poa-vehicle' },
  { id: 'llc', label: 'LLC MOA', route: '/llc' },
  { id: 'llc-new-moa', label: 'LLC Company Partners', route: '/llc-new-moa' },
  { id: 'llc-amendment-moa', label: 'LLC Amendment MOA', route: '/llc-amendment-moa' },
  { id: 'llc-to-spc', label: 'LLC to SPC', route: '/llc-to-spc' },
  { id: 'spc', label: 'SPC MOA', route: '/tool' },
  { id: 'ad-spc-founding-moa', label: 'AD SPC Founding MOA', route: '/tool' },
  { id: 'internal-agreement', label: 'Internal Agreement', route: '/internal-agreement' },
  { id: 'termination-letter', label: 'Termination Letter', route: '/termination-letter' },
  { id: 'adnoc-letter', label: 'ADNOC Letter', route: '/adnoc-letter' },
  { id: 'auth-letter', label: 'Authorization Letter', route: '/auth-letter' },
  { id: 'daman-letter', label: 'Daman Letter', route: '/daman-letter' },
  { id: 'focus-erp-permission', label: 'Focus ERP Permission', route: '/focus-erp-permission' },
  { id: 'cv', label: 'CV', route: '/cv' },
  { id: 'label-maker', label: 'Label Maker', route: '/label-maker' },
  { id: 'letterhead', label: 'Letterhead', route: '/letterhead' },
] as const

export type HistoryDocumentType = (typeof HISTORY_DOCUMENT_TYPES)[number]['id']

export interface HistoryEntry {
  id: string
  documentType: HistoryDocumentType
  title: string
  route: string
  data: unknown
  createdAt: string
  updatedAt: string
}

export function documentTypeLabel(id: string): string {
  return HISTORY_DOCUMENT_TYPES.find((item) => item.id === id)?.label ?? id
}
