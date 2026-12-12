import { supabase } from '@/lib/supabase'

/**
 * Storage Service — Reusable Supabase Storage helper for:
 * 1. gym-assets (public branding)
 * 2. member-photos (private member profile images)
 * 3. member-documents (private member document vault)
 */

const GYM_ASSETS_BUCKET = 'gym-assets'
const MEMBER_PHOTOS_BUCKET = 'member-photos'
const MEMBER_DOCUMENTS_BUCKET = 'member-documents'

// ====================================================================
// GYM ASSETS (PUBLIC BRANDING)
// ====================================================================

export async function uploadGymAsset(file, folder, fileName) {
  const storagePath = `${folder}/${fileName}`

  const { data, error } = await supabase.storage
    .from(GYM_ASSETS_BUCKET)
    .upload(storagePath, file, {
      upsert: true,
      contentType: file.type,
      cacheControl: '3600'
    })

  if (error) {
    console.error('[storageService] Upload gym asset failed:', error)
    throw error
  }

  return { path: data.path }
}

export async function uploadTrainerPhoto(file) {
  if (!file) throw new Error('File is required for trainer photo upload.')

  // Validate type & size
  const validTypes = ['image/jpeg', 'image/png', 'image/webp']
  if (!validTypes.includes(file.type)) {
    throw new Error('Invalid image format. Please upload JPG, PNG, or WEBP.')
  }

  const maxSizeInBytes = 5 * 1024 * 1024 // 5MB
  if (file.size > maxSizeInBytes) {
    throw new Error('Image size exceeds 5MB limit. Please upload a smaller file.')
  }

  const ext = file.name.split('.').pop().toLowerCase()
  const storagePath = `trainers/trainer-${Date.now()}-${Math.random().toString(36).substring(2, 7)}.${ext}`

  const { data, error } = await supabase.storage
    .from(GYM_ASSETS_BUCKET)
    .upload(storagePath, file, {
      upsert: true,
      contentType: file.type,
      cacheControl: '3600'
    })

  if (error) {
    console.error('[storageService] Upload trainer photo failed:', error)
    throw error
  }

  const { data: publicUrlData } = supabase.storage
    .from(GYM_ASSETS_BUCKET)
    .getPublicUrl(data.path)

  return {
    path: data.path,
    publicUrl: publicUrlData?.publicUrl || null
  }
}

export async function deleteGymAsset(storagePath) {
  if (!storagePath) return

  const { error } = await supabase.storage
    .from(GYM_ASSETS_BUCKET)
    .remove([storagePath])

  if (error) {
    console.warn('[storageService] Delete gym asset failed (non-fatal):', error)
  }
}

export function getGymAssetPublicUrl(storagePath) {
  if (!storagePath) return null

  const { data } = supabase.storage
    .from(GYM_ASSETS_BUCKET)
    .getPublicUrl(storagePath)

  return data?.publicUrl || null
}

// ====================================================================
// MEMBER PHOTOS (PRIVATE MEMBER PROFILES)
// ====================================================================

export async function uploadMemberPhotoFile(file, memberId) {
  if (!file || !memberId) throw new Error('File and memberId are required for photo upload.')

  const ext = file.name.split('.').pop().toLowerCase()
  const storagePath = `${memberId}/profile-${Date.now()}.${ext}`

  const { data, error } = await supabase.storage
    .from(MEMBER_PHOTOS_BUCKET)
    .upload(storagePath, file, {
      upsert: true,
      contentType: file.type
    })

  if (error) {
    console.error('[storageService] Upload member photo failed:', error)
    throw error
  }

  return { path: data.path }
}

export async function deleteMemberPhotoFile(storagePath) {
  if (!storagePath) return

  const { error } = await supabase.storage
    .from(MEMBER_PHOTOS_BUCKET)
    .remove([storagePath])

  if (error) {
    console.warn('[storageService] Delete member photo failed (non-fatal):', error)
  }
}

export async function getMemberPhotoSignedUrl(storagePath, expiresIn = 3600) {
  if (!storagePath) return null

  try {
    const { data, error } = await supabase.storage
      .from(MEMBER_PHOTOS_BUCKET)
      .createSignedUrl(storagePath, expiresIn)

    if (error) throw error
    return data?.signedUrl || null
  } catch (err) {
    console.warn('[storageService] Signed URL generation failed, fallback to public url:', err)
    // Fallback to getPublicUrl if bucket policy allows
    const { data } = supabase.storage.from(MEMBER_PHOTOS_BUCKET).getPublicUrl(storagePath)
    return data?.publicUrl || null
  }
}

// ====================================================================
// MEMBER DOCUMENTS (PRIVATE MEMBER VAULT)
// ====================================================================

export async function uploadMemberDocumentFile(file, memberId) {
  if (!file || !memberId) throw new Error('File and memberId are required for document upload.')

  const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_')
  const storagePath = `${memberId}/doc-${Date.now()}-${cleanFileName}`

  const { data, error } = await supabase.storage
    .from(MEMBER_DOCUMENTS_BUCKET)
    .upload(storagePath, file, {
      upsert: true,
      contentType: file.type
    })

  if (error) {
    console.error('[storageService] Upload member document failed:', error)
    throw error
  }

  return { path: data.path, fileName: cleanFileName }
}

export async function deleteMemberDocumentFile(storagePath) {
  if (!storagePath) return

  const { error } = await supabase.storage
    .from(MEMBER_DOCUMENTS_BUCKET)
    .remove([storagePath])

  if (error) {
    console.warn('[storageService] Delete member document file failed (non-fatal):', error)
  }
}

export async function getMemberDocumentViewUrl(storagePath, expiresIn = 3600) {
  if (!storagePath) return null

  try {
    const { data, error } = await supabase.storage
      .from(MEMBER_DOCUMENTS_BUCKET)
      .createSignedUrl(storagePath, expiresIn)

    if (error) throw error
    return data?.signedUrl || null
  } catch (err) {
    console.error('[storageService] Error generating document view URL:', err)
    return null
  }
}

export async function getMemberDocumentDownloadUrl(storagePath, downloadName = null) {
  if (!storagePath) return null

  try {
    const options = { expiresIn: 3600 }
    if (downloadName) options.download = downloadName

    const { data, error } = await supabase.storage
      .from(MEMBER_DOCUMENTS_BUCKET)
      .createSignedUrl(storagePath, options.expiresIn, options)

    if (error) throw error
    return data?.signedUrl || null
  } catch (err) {
    console.error('[storageService] Error generating document download URL:', err)
    return null
  }
}
