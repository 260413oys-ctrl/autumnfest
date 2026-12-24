import { Router } from 'express'
import { adminSupabase } from '../lib/supabase.js'
import { cacheGet, cacheSet } from '../lib/cache.js'
import { asyncHandler, checkSupabase } from '../lib/errors.js'

const router = Router()

// GET /api/faq — 전체 FAQ (카테고리/순서)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const cacheKey = 'faq:all'
    const cached = cacheGet(cacheKey)
    if (cached) return res.json({ data: cached, cached: true })

    const data = checkSupabase(
      await adminSupabase
        .from('faq')
        .select('*')
        .order('category', { ascending: true })
        .order('sort_order', { ascending: true }),
      'FAQ 조회 실패',
    )
    cacheSet(cacheKey, data, 300000)
    res.json({ data })
  }),
)

export default router
