import React, { useState, useEffect, useRef } from 'react'
import { Camera, Upload, Trash2, Loader2, User, AlertCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { AlertDialog } from '@/components/ui/alert-dialog'
import { getMemberPhotoSignedUrl } from '@/services/storageService'
import { uploadAndSetMemberPhoto, removeMemberPhoto } from '@/services/memberService'

const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE_BYTES = 5 * 1024 * 1024 // 5 MB

export function MemberPhotoUploader({
  memberId = null,
  currentPhotoPath = null,
  onPhotoPathChange,
  // For new member registration (when memberId doesn't exist yet)
  stagedPhotoFile = null,
  onStagedPhotoChange
}) {
  const fileInputRef = useRef(null)
  const [photoUrl, setPhotoUrl] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [previewUrl, setPreviewUrl] = useState(null)
  const [isRemovePromptOpen, setIsRemovePromptOpen] = useState(false)

  // Load signed URL for existing member photo
  useEffect(() => {
    let isMounted = true
    async function loadPhotoUrl() {
      if (currentPhotoPath) {
        const url = await getMemberPhotoSignedUrl(currentPhotoPath)
        if (isMounted) setPhotoUrl(url)
      } else {
        if (isMounted) setPhotoUrl(null)
      }
    }
    loadPhotoUrl()
    return () => { isMounted = false }
  }, [currentPhotoPath])

  // Handle staged photo preview (for new member registration)
  useEffect(() => {
    if (stagedPhotoFile) {
      const url = URL.createObjectURL(stagedPhotoFile)
      setPreviewUrl(url)
      return () => URL.revokeObjectURL(url)
    } else {
      setPreviewUrl(null)
    }
  }, [stagedPhotoFile])

  const validateFile = (file) => {
    if (!ALLOWED_TYPES.includes(file.type)) {
      return 'Invalid image type. Allowed: JPG, PNG, WEBP.'
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `File too large. Max allowed size is 5MB (Selected: ${(file.size / (1024 * 1024)).toFixed(1)}MB).`
    }
    return null
  }

  const handleFileSelect = async (e) => {
    const file = e.target.files?.[0]
    if (!file) return

    setError(null)
    const err = validateFile(file)
    if (err) {
      setError(err)
      e.target.value = ''
      return
    }

    if (memberId) {
      // Direct upload for existing member
      setLoading(true)
      try {
        const newPath = await uploadAndSetMemberPhoto(memberId, file, currentPhotoPath)
        const newSignedUrl = await getMemberPhotoSignedUrl(newPath)
        setPhotoUrl(newSignedUrl)
        if (onPhotoPathChange) onPhotoPathChange(newPath)
      } catch (uploadErr) {
        console.error('[MemberPhotoUploader] Upload error:', uploadErr)
        setError(uploadErr.message || 'Failed to upload profile photo.')
      } finally {
        setLoading(false)
        e.target.value = ''
      }
    } else {
      // Stage for new member registration
      if (onStagedPhotoChange) onStagedPhotoChange(file)
      e.target.value = ''
    }
  }

  const confirmRemovePhoto = async () => {
    setError(null)
    if (memberId && currentPhotoPath) {
      setLoading(true)
      try {
        await removeMemberPhoto(memberId, currentPhotoPath)
        setPhotoUrl(null)
        if (onPhotoPathChange) onPhotoPathChange(null)
      } catch (remErr) {
        console.error('[MemberPhotoUploader] Remove error:', remErr)
        setError(remErr.message || 'Failed to remove profile photo.')
      } finally {
        setLoading(false)
        setIsRemovePromptOpen(false)
      }
    } else {
      // Remove staged photo
      if (onStagedPhotoChange) onStagedPhotoChange(null)
      setIsRemovePromptOpen(false)
    }
  }

  const activeImageSrc = previewUrl || photoUrl

  return (
    <div className="space-y-2">
      <label className="text-xs font-semibold text-foreground flex items-center gap-1.5">
        <Camera className="w-3.5 h-3.5 text-primary" />
        Member Profile Photo
      </label>

      <div className="flex items-center gap-4 p-3 rounded-xl border border-border/60 bg-muted/20">
        {/* Photo Avatar / Spinner / Placeholder */}
        <div className="relative flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-card border border-border/80 shadow-sm overflow-hidden">
          {loading ? (
            <Loader2 className="w-6 h-6 text-primary animate-spin" />
          ) : activeImageSrc ? (
            <img src={activeImageSrc} alt="Profile" className="h-full w-full object-cover" />
          ) : (
            <User className="w-8 h-8 text-muted-foreground/50" />
          )}
        </div>

        {/* Info & Actions */}
        <div className="flex-1 min-w-0 space-y-1">
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={loading}
              onClick={() => fileInputRef.current?.click()}
              className="gap-1.5 text-xs h-7"
            >
              <Upload className="w-3 h-3" />
              {activeImageSrc ? 'Replace Photo' : 'Upload Photo'}
            </Button>

            {activeImageSrc && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={loading}
                onClick={() => setIsRemovePromptOpen(true)}
                className="gap-1 text-xs h-7 text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="w-3 h-3" />
                Remove
              </Button>
            )}
          </div>

          <p className="text-[11px] text-muted-foreground">
            JPG, PNG or WEBP · Max 5 MB
          </p>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-destructive bg-destructive/10 p-2 rounded-lg border border-destructive/20">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFileSelect}
      />

      <AlertDialog
        isOpen={isRemovePromptOpen}
        onClose={() => setIsRemovePromptOpen(false)}
        title="Remove Profile Photo"
        description="Are you sure you want to remove this member's profile photo?"
        confirmText="Remove Photo"
        onConfirm={confirmRemovePhoto}
        isLoading={loading}
      />
    </div>
  )
}
