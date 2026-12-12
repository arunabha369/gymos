import { z } from 'zod'

export const planFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, { message: 'Plan name must be at least 2 characters long.' })
    .max(100, { message: 'Plan name cannot exceed 100 characters.' }),

  price: z
    .union([z.string(), z.number()])
    .refine(
      (val) => {
        if (val === undefined || val === null || val === '') return false
        const num = Number(val)
        return !isNaN(num) && num > 0
      },
      { message: 'Price must be greater than ₹0 (e.g. ₹500).' }
    ),

  duration_days: z
    .union([z.string(), z.number()])
    .refine(
      (val) => {
        if (val === undefined || val === null || val === '') return false
        const num = Number(val)
        return !isNaN(num) && num >= 1 && num <= 3650
      },
      { message: 'Duration must be at least 1 day.' }
    ),

  display_order: z
    .union([z.string(), z.number()])
    .optional()
    .refine(
      (val) => {
        if (val === undefined || val === null || val === '') return true
        const num = Number(val)
        return !isNaN(num) && num >= 0
      },
      { message: 'Display order must be a non-negative number.' }
    ),

  description: z.string().trim().optional(),
  features: z.string().trim().optional(),
  status: z.enum(['active', 'inactive', 'archived'], {
    invalid_type_error: 'Please select a valid status.'
  }),
  is_public: z.boolean().default(true)
})

export function validatePlanForm(formData) {
  const result = planFormSchema.safeParse(formData)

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
