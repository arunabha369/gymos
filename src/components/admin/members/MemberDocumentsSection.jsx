import React, { useState, useEffect, useRef } from 'react'
import { FileText, Upload, Trash2, ExternalLink, Loader2, AlertCircle, Plus, FileCheck, Eye } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Select } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { DocumentViewerModal } from '@/components/admin/members/DocumentViewerModal'
import { getMemberDocumentDownloadUrl } from '@/services/storageService'
import { fetchMemberDocuments, uploadMemberDocument, deleteMemberDocument } from '@/services/memberService'
import { formatDate } from '@/lib/utils'

const MAX_DOC_SIZE_BYTES = 10 * 1024 * 1024 // 10 MB

const DOC_TYPE_LABELS = {
  id_proof: 'ID Proof',
  medical_certificate: 'Medical Certificate',
  agreement: 'Agreement Form',
  other: 'Other Document'
}

function formatBytes(bytes) {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`
}

export function MemberDocumentsSection({
  memberId = null,
  initialDocuments = [],
  // For new member registration
  stagedDocuments = [],
  onStagedDocumentsChange
}) {
  const fileInputRef = useRef(null)
  const [documents, setDocuments] = useState(initialDocuments)
  const [loading, setLoading] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState(null)

  // Document upload form state
  const [newDocName, setNewDocName] = useState('')
  const [newDocType, setNewDocType] = useState('id_proof')
  const [selectedFile, setSelectedFile] = useState(null)
  const [showAddForm, setShowAddForm] = useState(false)

  // Document viewer modal state
  const [previewDoc, setPreviewDoc] = useState(null)
  const [docToDelete, setDocToDelete] = useState(null)

  // Load existing member documents when editing
  useEffect(() => {
    async function loadDocs() {
      if (!memberId) return
      setLoading(true)
      try {
        const list = await fetchMemberDocuments(memberId)
        setDocuments(list)
      } catch (err) {
        console.error('[MemberDocumentsSection] Error loading docs:', err)
      } finally {
        setLoading(false)
      }
    }

    if (memberId) {
      loadDocs()
    }
  }, [memberId])

  const handleFileChange = (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (file.size > MAX_DOC_SIZE_BYTES) {
      setError(`File size exceeds 10 MB limit (${formatBytes(file.size)}).`)
      e.target.value = ''
      return
    }

    setError(null)
    setSelectedFile(file)
    if (!newDocName.trim()) {
      const nameWithoutExt = file.name.substring(0, file.name.lastIndexOf('.')) || file.name
      setNewDocName(nameWithoutExt.replace(/[-_]/g, ' '))
    }
  }

  const handleAddDocument = async (e) => {
    if (e?.preventDefault) e.preventDefault()
    if (!selectedFile) {
      setError('Please select a file to upload.')
      return
    }

    const docName = newDocName.trim() || selectedFile.name

    if (memberId) {
      setUploading(true)
      setError(null)

      try {
        const newDoc = await uploadMemberDocument(memberId, {
          file: selectedFile,
          documentName: docName,
          documentType: newDocType
        })

        setDocuments((prev) => [newDoc, ...prev])
        resetForm()
      } catch (err) {
        console.error('[MemberDocumentsSection] Upload error:', err)
        setError(err.message || 'Failed to upload document.')
      } finally {
        setUploading(false)
      }
    } else {
      const stagedItem = {
        id: `staged-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        file: selectedFile,
        document_name: docName,
        document_type: newDocType,
        file_name: selectedFile.name,
        file_size: selectedFile.size,
        mime_type: selectedFile.type,
        created_at: new Date().toISOString()
      }

      if (onStagedDocumentsChange) {
        onStagedDocumentsChange([...stagedDocuments, stagedItem])
      }

      resetForm()
    }
  }

  const confirmDeleteDocument = async () => {
    if (!docToDelete) return
    const doc = docToDelete
    setError(null)

    if (memberId && doc.id && !doc.id.startsWith('staged-')) {
      setUploading(true)
      try {
        await deleteMemberDocument(doc.id, doc.file_path)
        setDocuments((prev) => prev.filter((d) => d.id !== doc.id))
      } catch (err) {
        console.error('[MemberDocumentsSection] Delete error:', err)
        setError('Failed to delete document.')
      } finally {
        setUploading(false)
        setDocToDelete(null)
      }
    } else {
      if (onStagedDocumentsChange) {
        onStagedDocumentsChange(stagedDocuments.filter((d) => d.id !== doc.id))
      }
      setDocToDelete(null)
    }
  }

  const resetForm = () => {
    setSelectedFile(null)
    setNewDocName('')
    setNewDocType('id_proof')
    setShowAddForm(false)
    setError(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
  }

  const activeDocList = memberId ? documents : stagedDocuments

  return (
    <div className="space-y-3 pt-2 border-t border-border/40">
      <div className="flex items-center justify-between">
        <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-emerald-400" />
          Member Documents & Vault
        </label>

        {!showAddForm && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAddForm(true)}
            className="gap-1 text-xs h-7"
          >
            <Plus className="w-3 h-3" />
            <span>Add Document</span>
          </Button>
        )}
      </div>

      {/* Add Document Inline Form */}
      {showAddForm && (
        <div className="p-3 rounded-xl border border-primary/30 bg-primary/5 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-[11px] font-medium text-foreground">Document Title *</label>
              <Input
                placeholder="e.g. Aadhar Card / Medical Cert"
                value={newDocName}
                onChange={(e) => setNewDocName(e.target.value)}
                className="h-8 text-xs"
                required
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-medium text-foreground">Document Type</label>
              <Select
                value={newDocType}
                onChange={(e) => setNewDocType(e.target.value)}
                className="h-8 text-xs"
              >
                <option value="id_proof">ID Proof</option>
                <option value="medical_certificate">Medical Certificate</option>
                <option value="agreement">Agreement Form</option>
                <option value="other">Other Document</option>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => fileInputRef.current?.click()}
              className="gap-1.5 text-xs h-8"
            >
              <Upload className="w-3.5 h-3.5" />
              {selectedFile ? 'Change File' : 'Choose File *'}
            </Button>
            <span className="text-xs text-muted-foreground truncate flex-1">
              {selectedFile ? `${selectedFile.name} (${formatBytes(selectedFile.size)})` : 'No file chosen (PDF, Images, Docx)'}
            </span>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border/30">
            <Button type="button" variant="ghost" size="sm" onClick={resetForm} disabled={uploading} className="h-7 text-xs">
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={handleAddDocument} isLoading={uploading} className="h-7 text-xs gap-1">
              <FileCheck className="w-3.5 h-3.5" />
              <span>{memberId ? 'Upload & Attach' : 'Add to Registration'}</span>
            </Button>
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-destructive bg-destructive/10 p-2 rounded-lg border border-destructive/20">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Document List / Empty State */}
      {loading ? (
        <div className="flex items-center justify-center p-4 text-xs text-muted-foreground gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>Loading documents…</span>
        </div>
      ) : activeDocList.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-4 rounded-xl border border-dashed border-border/60 bg-muted/10 text-center gap-1.5">
          <FileText className="w-6 h-6 text-muted-foreground/40" />
          <p className="text-xs font-medium text-foreground">No documents uploaded</p>
          <p className="text-[11px] text-muted-foreground">Attach member ID proof, medical form, or agreements.</p>
        </div>
      ) : (
        <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
          {activeDocList.map((doc) => (
            <div key={doc.id} className="flex items-center justify-between p-2.5 rounded-lg border border-border/50 bg-card/60 hover:bg-card transition-colors text-xs gap-2 group">
              <div
                onClick={() => doc.file_path && setPreviewDoc(doc)}
                className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1"
                title="Click to view document"
              >
                <FileText className="w-4 h-4 text-primary shrink-0 group-hover:scale-110 transition-transform" />
                <div className="flex flex-col min-w-0">
                  <span className="font-semibold text-foreground truncate group-hover:text-primary transition-colors">
                    {doc.document_name}
                  </span>
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                    <span>{formatBytes(doc.file_size)}</span>
                    <span>•</span>
                    <span>{formatDate(doc.created_at)}</span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Badge variant="outline" className="text-[10px] capitalize">
                  {DOC_TYPE_LABELS[doc.document_type] || doc.document_type}
                </Badge>

                {doc.file_path && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setPreviewDoc(doc)}
                    className="h-7 px-2 text-[11px] gap-1"
                    title="View & Open Document"
                  >
                    <Eye className="w-3.5 h-3.5 text-primary" />
                    <span>View</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setDocToDelete(doc)}
                  className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                  title="Delete Document"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,.webp,.docx,.txt"
        className="hidden"
        onChange={handleFileChange}
      />

      {/* Document Previewer Modal */}
      <DocumentViewerModal
        isOpen={Boolean(previewDoc)}
        onClose={() => setPreviewDoc(null)}
        document={previewDoc}
      />

      <AlertDialog
        isOpen={Boolean(docToDelete)}
        onClose={() => setDocToDelete(null)}
        title="Delete Document"
        description={`Are you sure you want to delete "${docToDelete?.document_name}"?`}
        confirmText="Delete Document"
        onConfirm={confirmDeleteDocument}
        isLoading={uploading}
      />
    </div>
  )
}
