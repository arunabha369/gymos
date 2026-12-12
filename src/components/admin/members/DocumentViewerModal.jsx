import React, { useState, useEffect } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { getMemberDocumentViewUrl, getMemberDocumentDownloadUrl } from '@/services/storageService'
import { formatDate } from '@/lib/utils'
import {
  FileText,
  ExternalLink,
  Download,
  Loader2,
  FileCheck,
  Eye,
  AlertCircle
} from 'lucide-react'

const DOC_TYPE_LABELS = {
  id_proof: 'ID Proof',
  medical_certificate: 'Medical Certificate',
  agreement: 'Agreement Form',
  other: 'Other Document'
}

export function DocumentViewerModal({ isOpen, onClose, document: doc = null }) {
  const [viewUrl, setViewUrl] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    async function loadSignedViewUrl() {
      if (!isOpen || !doc?.file_path) {
        setViewUrl(null)
        setError(null)
        return
      }

      setLoading(true)
      setError(null)
      try {
        const url = await getMemberDocumentViewUrl(doc.file_path)
        if (url) {
          setViewUrl(url)
        } else {
          setError('Could not generate secure view URL for this document.')
        }
      } catch (err) {
        console.error('[DocumentViewerModal] Error loading signed URL:', err)
        setError('Failed to load document preview.')
      } finally {
        setLoading(false)
      }
    }

    loadSignedViewUrl()
  }, [isOpen, doc])

  if (!doc) return null

  const fileNameLower = (doc.file_name || doc.file_path || '').toLowerCase()
  const mimeType = (doc.mime_type || '').toLowerCase()

  const isImage =
    mimeType.startsWith('image/') ||
    fileNameLower.endsWith('.jpg') ||
    fileNameLower.endsWith('.jpeg') ||
    fileNameLower.endsWith('.png') ||
    fileNameLower.endsWith('.webp')

  const isPdf =
    mimeType.includes('pdf') ||
    fileNameLower.endsWith('.pdf')

  const handleOpenNewTab = () => {
    if (viewUrl) {
      window.open(viewUrl, '_blank', 'noopener,noreferrer')
    }
  }

  const handleDownload = async () => {
    try {
      const downloadUrl = await getMemberDocumentDownloadUrl(doc.file_path, doc.document_name)
      if (downloadUrl) {
        const a = document.createElement('a')
        a.href = downloadUrl
        a.download = doc.document_name || 'document'
        document.body.appendChild(a)
        a.click()
        document.body.removeChild(a)
      }
    } catch (err) {
      console.error('[DocumentViewerModal] Download error:', err)
      if (viewUrl) window.open(viewUrl, '_blank')
    }
  }

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={doc.document_name || 'Document Preview'}
      description={`${DOC_TYPE_LABELS[doc.document_type] || 'Member Document'} · Uploaded on ${formatDate(doc.created_at)}`}
    >
      <div className="space-y-4 pt-1">
        {/* Header Action Bar */}
        <div className="flex items-center justify-between p-3 rounded-xl border border-border/60 bg-muted/20">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-primary shrink-0" />
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-bold text-foreground truncate">{doc.document_name}</span>
              <span className="text-[10px] text-muted-foreground truncate">{doc.file_name}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <Badge variant="outline" className="text-[10px] capitalize">
              {DOC_TYPE_LABELS[doc.document_type] || doc.document_type}
            </Badge>

            {viewUrl && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleOpenNewTab}
                className="h-7 text-xs gap-1"
                title="Open in New Tab"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline-block">Open Tab</span>
              </Button>
            )}

            {viewUrl && (
              <Button
                type="button"
                size="sm"
                onClick={handleDownload}
                className="h-7 text-xs gap-1"
                title="Download Document"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline-block">Download</span>
              </Button>
            )}
          </div>
        </div>

        {/* Preview Container */}
        <div className="relative min-h-[350px] max-h-[65vh] w-full rounded-xl border border-border bg-card/60 overflow-hidden flex items-center justify-center p-2">
          {loading ? (
            <div className="flex flex-col items-center justify-center p-8 gap-3">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <p className="text-xs text-muted-foreground font-medium">Loading document preview...</p>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center p-8 text-center gap-3">
              <AlertCircle className="w-8 h-8 text-destructive" />
              <p className="text-xs font-semibold text-foreground">{error}</p>
            </div>
          ) : isImage && viewUrl ? (
            <div className="flex items-center justify-center w-full h-full max-h-[60vh] overflow-auto p-2">
              <img
                src={viewUrl}
                alt={doc.document_name}
                className="max-h-[58vh] w-auto max-w-full object-contain rounded-lg shadow-md border border-border/40"
              />
            </div>
          ) : isPdf && viewUrl ? (
            <iframe
              src={viewUrl}
              title={doc.document_name}
              className="w-full h-[60vh] rounded-lg border-0 bg-white"
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-8 text-center gap-4">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <FileCheck className="w-8 h-8" />
              </div>
              <div>
                <p className="text-sm font-bold text-foreground">{doc.document_name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Direct inline preview is available for Images (JPG, PNG, WEBP) & PDF documents.
                </p>
              </div>
              <Button onClick={handleOpenNewTab} size="sm" className="gap-1.5 text-xs">
                <ExternalLink className="w-4 h-4" />
                <span>Open File in Browser</span>
              </Button>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-end pt-3 border-t border-border/40">
          <Button variant="outline" size="sm" onClick={onClose} className="text-xs">
            Close Preview
          </Button>
        </div>
      </div>
    </Dialog>
  )
}
