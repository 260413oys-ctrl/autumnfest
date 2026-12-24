import { Router } from 'express'
import { adminSupabase } from '../lib/supabase.js'
import { cacheGet, cacheSet } from '../lib/cache.js'
import { asyncHandler, checkSupabase } from '../lib/errors.js'

const router = Router()

// GET /api/notices — 발행된 공지사항 (핀 먼저, 최신순)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const cacheKey = 'notices:published'
    const cached = cacheGet(cacheKey)
    if (cached) return res.json({ data: cached, cached: true })

    const data = checkSupabase(
      await adminSupabase
        .from('notices')
        .select('*')
        .order('is_pinned', { ascending: false })
        .order('published_at', { ascending: false }),
      '공지사항 조회 실패',
    )
    cacheSet(cacheKey, data, 120000)
    res.json({ data })
  }),
)

export default router
