import { z } from 'zod'
export const menuAiItemsSchema = z.strictObject({
  items: z
    .array(
      z.strictObject({
        name: z.string().min(1).max(80),
        price: z.number().min(0).max(10_000_000).nullable(),
        category: z.string().min(1).max(60).nullable(),
        description: z.string().max(1000),
        uncertain: z.boolean(),
        warning: z.string().max(200),
      }),
    )
    .min(1)
    .max(200),
})
export const fallbackReasonSchema = z.enum([
  'not_configured',
  'quota_exhausted',
  'rate_limited',
  'daily_limit',
  'unavailable',
  'invalid_result',
  'image_too_large',
])
export type MenuAiFallbackReason = z.infer<typeof fallbackReasonSchema>
export const menuAiAvailabilitySchema = z.object({
  available: z.boolean(),
  reason: fallbackReasonSchema.optional(),
})
export const menuAiResponseSchema = z.discriminatedUnion('mode', [
  z.object({ mode: z.literal('ai'), items: menuAiItemsSchema.shape.items }),
  z.object({ mode: z.literal('local'), reason: fallbackReasonSchema }),
])
export type MenuAiResponse = z.infer<typeof menuAiResponseSchema>
export type MenuAiItem = z.infer<typeof menuAiItemsSchema>['items'][number]
