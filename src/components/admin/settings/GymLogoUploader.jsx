import React, { useState, useRef, useCallback } from 'react'
import { Upload, ImageIcon, CheckCircle, AlertCircle, Loader2, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { uploadGymAsset, deleteGymAsset, getGymAssetPublicUrl } from '@/services/storageService'
import { updateGymSettings } from '@/services/settingsService'

// ─── Config ──────────────────────────────────────────────────────────────────

const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml']
const ALLOWED_EXTENSIONS = '.png, .jpg, .jpeg, .webp, .svg'
const MAX_SIZE_BYTES = 2 * 1024 * 1024 // 2 MB
const STORAGE_FOLDER = 'logo'

/**
 * Generate a unique timestamped file name for each upload
 * to prevent browser caching issues and safe replacement deletion.
 */
function getStorageFileName(file) {
  const ext = file.name.split('.').pop().toLowerCase()
  return `gym-logo-${Date.now()}.${ext}`
}

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * GymLogoUploader
 *
 * Props:
 *   settingsId      {string}      - gym_settings row ID
 *   currentLogoPath {string|null} - existing logo_path from gym_settings
 *   onUploadSuccess {(newPath: string|null) => void}
 */
export function GymLogoUploader({ settingsId, currentLogoPath, onUploadSuccess }) {
  const fileInputRef = useRef(null)

  const [uploadState, setUploadState] = useState('idle') // idle | uploading | success | error
  const [uploadError, setUploadError] = useState(null)
  const [validationError, setValidationError] = useState(null)
  const [previewSrc, setPreviewSrc] = useState(null) // temporary browser blob preview URL

  // Derived public URL directly from current logo path prop
  const currentLogoUrl = currentLogoPath ? getGymAssetPublicUrl(currentLogoPath) : null

  // ── Validate selected file ────────────────────────────────────────────────

  function validateFile(file) {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return `Invalid file type. Allowed formats: PNG, JPG, WEBP, SVG.`
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `File too large. Maximum allowed size is 2 MB (selected: ${(file.size / 1024 / 1024).toFixed(2)} MB).`
    }
    return null
  }

  // ── Handle file selection & upload ───────────────────────────────────────

  const handleFileChange = useCallback(async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    // Reset state
    setValidationError(null)
    setUploadError(null)
    setUploadState('idle')
    setPreviewSrc(null)

    // Validate
    const validationMsg = validateFile(file)
    if (validationMsg) {
      setValidationError(validationMsg)
      e.target.value = ''
      return
    }

    // Freeze old path for post-upload cleanup
    const oldPath = currentLogoPath ?? null

    // Show temporary browser preview while uploading
    const tempPreview = URL.createObjectURL(file)
    setPreviewSrc(tempPreview)
    setUploadState('uploading')

    try {
      // Step 1: Upload new logo to Supabase Storage with unique filename
      const fileName = getStorageFileName(file)
      const { path: newPath } = await uploadGymAsset(file, STORAGE_FOLDER, fileName)

      // Step 2: Update gym_settings DB record
      try {
        await updateGymSettings(settingsId, { logo_path: newPath })
      } catch (dbError) {
        // DB update failed → rollback: delete newly uploaded storage object
        await deleteGymAsset(newPath)
        throw new Error('Logo saved to storage but database update failed. Changes rolled back.')
      }

      // Step 3: Notify parent component of new path & revoke blob preview
      URL.revokeObjectURL(tempPreview)
      setPreviewSrc(null)
      setUploadState('success')
      onUploadSuccess(newPath)

      // Step 4: Safely delete OLD file from Storage ONLY IF it exists and is different
      if (oldPath && oldPath !== newPath) {
        await deleteGymAsset(oldPath)
      }

      // Reset success status badge after 3s
      setTimeout(() => setUploadState('idle'), 3000)

    } catch (err) {
      console.error('[GymLogoUploader] Upload error:', err)
      URL.revokeObjectURL(tempPreview)
      setPreviewSrc(null)
      setUploadState('error')
      setUploadError(err.message || 'Upload failed. Please try again.')
    } finally {
      e.target.value = ''
    }
  }, [currentLogoPath, settingsId, onUploadSuccess])

  // ── Remove logo ───────────────────────────────────────────────────────────

  const handleRemoveLogo = useCallback(async () => {
    if (!currentLogoPath) return

    const pathToDelete = currentLogoPath

    setUploadState('uploading')
    setUploadError(null)
    setValidationError(null)

    try {
      // Step 1: Clear logo_path in DB
      await updateGymSettings(settingsId, { logo_path: null })

      // Step 2: Delete actual Storage file
      await deleteGymAsset(pathToDelete)

      setUploadState('idle')
      onUploadSuccess(null)
    } catch (err) {
      console.error('[GymLogoUploader] Remove logo error:', err)
      setUploadState('error')
      setUploadError(err.message || 'Failed to remove logo. Please try again.')
    }
  }, [currentLogoPath, settingsId, onUploadSuccess])

  // ── Drag and drop ─────────────────────────────────────────────────────────

  const [isDragging, setIsDragging] = useState(false)

  const handleDrop = useCallback((e) => {
    e.preventDefault()
    setIsDragging(false)
    const file = e.dataTransfer.files?.[0]
    if (file) {
      const dt = new DataTransfer()
      dt.items.add(file)
      fileInputRef.current.files = dt.files
      fileInputRef.current.dispatchEvent(new Event('change', { bubbles: true }))
    }
  }, [])

  // Display priority: 1. Temporary blob preview while uploading, 2. Current public URL
  const displaySrc = previewSrc || currentLogoUrl
  const isUploading = uploadState === 'uploading'

  return (
    <div className="space-y-3">
      {/* Logo Preview Container */}
      <div
        className={[
          'relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed transition-all duration-200 p-6 gap-3',
          isDragging
            ? 'border-primary bg-primary/10 scale-[1.01]'
            : displaySrc
              ? 'border-border/60 bg-card/40'
              : 'border-border/40 bg-muted/10 hover:border-primary/40 hover:bg-muted/20',
        ].join(' ')}
        onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
      >
        {/* Spinner overlay during upload */}
        {isUploading && (
          <div className="absolute inset-0 flex flex-col items-center justify-center rounded-xl bg-background/70 backdrop-blur-sm z-10 gap-2">
            <Loader2 className="w-8 h-8 text-primary animate-spin" />
            <span className="text-xs text-muted-foreground font-medium">Uploading logo…</span>
          </div>
        )}

        {displaySrc ? (
          /* Existing / Preview Logo */
          <div className="flex flex-col items-center gap-3 w-full">
            <div className="relative">
              <img
                src={displaySrc}
                alt="Gym Logo"
                className="h-24 w-24 object-contain rounded-lg ring-2 ring-border/40 bg-white p-1 shadow"
              />
              {uploadState === 'success' && (
                <span className="absolute -top-2 -right-2 flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 shadow-lg">
                  <CheckCircle className="w-4 h-4 text-white" />
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isUploading}
                className="gap-1.5 text-xs"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="w-3.5 h-3.5" />
                Replace Logo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={isUploading}
                className="gap-1.5 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                onClick={handleRemoveLogo}
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </Button>
            </div>
          </div>
        ) : (
          /* Empty State */
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="flex h-14 w-14 items-center justify-center rounded-full bg-muted/30 text-muted-foreground/60">
              <ImageIcon className="w-7 h-7" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">No gym logo uploaded</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Drag &amp; drop or click to upload
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={isUploading}
              className="gap-1.5"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="w-3.5 h-3.5" />
              Upload Logo
            </Button>
            <p className="text-[10px] text-muted-foreground/70">
              {ALLOWED_EXTENSIONS.toUpperCase()} · Max 2 MB
            </p>
          </div>
        )}
      </div>

      {/* Validation Error */}
      {validationError && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
          <AlertCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
          <p className="text-xs text-destructive">{validationError}</p>
        </div>
      )}

      {/* Upload Error */}
      {uploadState === 'error' && uploadError && (
        <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2">
          <AlertCircle className="w-4 h-4 text-destructive mt-0.5 shrink-0" />
          <div className="flex-1 min-w-0">
            <p className="text-xs text-destructive">{uploadError}</p>
          </div>
          <button
            type="button"
            className="text-[10px] text-destructive underline underline-offset-2 shrink-0 hover:no-underline"
            onClick={() => { setUploadState('idle'); setUploadError(null) }}
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept={ALLOWED_TYPES.join(',')}
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  )
}
