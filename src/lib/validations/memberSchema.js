import { z } from 'zod'

/**
 * Indian Mobile Phone Regex:
 * Accepts optional +91 / 91 / 0 prefix, followed by 10 digits starting with 6, 7, 8, or 9.
 * E.g., 9876543210, +91 9876543210, 09876543210, +91-98765-43210
 */
const indianPhoneRegex = /^(?:\+?91[\s-]?)?[0]?[6-9]\d{9}$/

export const memberFormSchema = z.object({
  full_name: z
    .string()
    .trim()
    .min(2, { message: 'Full name must be at least 2 characters long.' })
    .max(100, { message: 'Full name cannot exceed 100 characters.' }),

  phone: z
    .string()
    .trim()
    .min(1, { message: 'Phone number is required.' })
    .refine((val) => indianPhoneRegex.test(val.replace(/\s+/g, '')), {
      message: 'Please enter a valid 10-digit Indian mobile number (e.g. 9876543210 or +91 9876543210).'
    }),

  email: z
    .string()
    .trim()
    .optional()
    .refine((val) => !val || val === '' || z.string().email().safeParse(val).success, {
      message: 'Please enter a valid email address (e.g. name@example.com).'
    }),

  gender: z.enum(['male', 'female', 'other'], {
    invalid_type_error: 'Please select a valid gender.'
  }),

  dob: z
    .string()
    .optional()
    .refine(
      (val) => {
        if (!val || val === '') return true
        const dobDate = new Date(val)
        const today = new Date()
        return dobDate <= today
      },
      { message: 'Date of birth cannot be in the future.' }
    ),

  joined_date: z
    .string()
    .min(1, { message: 'Joined date is required.' }),

  emergency_contact: z
    .string()
    .trim()
    .optional(),

  status: z.enum(['active', 'inactive', 'suspended', 'expired'], {
    invalid_type_error: 'Please select a valid member status.'
  }),

  photo_path: z.string().nullable().optional()
})

/**
 * Helper function to validate form data using Zod
 * @returns {{ success: boolean, data?: object, errors?: Record<string, string> }}
 */
export function validateMemberForm(formData) {
  const result = memberFormSchema.safeParse(formData)

  if (result.success) {
    return { success: true, data: result.data }
  }

  const errors = {}
  result.error.issues.forEach((issue) => {
    const fieldName = issue.path[0]
    if (fieldName && !errors[fieldName]) {
      errors[fieldName] = issue.message
    }
  })

  return { success: false, errors }
}
