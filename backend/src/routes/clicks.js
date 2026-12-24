import { Router } from 'express'
import { adminSupabase } from '../lib/supabase.js'
import { cacheGet, cacheSet, cacheInvalidatePattern } from '../lib/cache.js'
import { asyncHandler, checkSupabase } from '../lib/errors.js'

const router = Router()

// POST /api/clicks — 카드 클릭 기록 (익명 가능)
// 바디: { slug: string, session_id?: string }
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { slug, session_id } = req.body || {}
    if (!slug || typeof slug !== 'string') {
      return res.status(400).json({ error: 'slug 가 필요합니다.' })
    }

    // service_role로 RPC 호출 — 클라이언트 키 노출 없이 안전하게 기록
    const result = await adminSupabase.rpc('record_program_click', {
      p_slug: slug,
      p_session_id: session_id ?? null,
    })
    if (result.error) {
      return res.status(502).json({
        error: '클릭 기록 실패',
        details: { code: result.error.code, message: result.error.message },
      })
    }
    // 집계 캐시 무효화
    cacheInvalidatePattern('clicks:stats')
    res.status(201).json({ ok: true })
  }),
)

// GET /api/clicks/stats — 프로그램별 클릭수 집계 (인기순)
router.get(
  '/stats',
  asyncHandler(async (req, res) => {
    const cacheKey = 'clicks:stats:all'
    const cached = cacheGet(cacheKey)
    if (cached) return res.json({ data: cached, cached: true })

    const data = checkSupabase(
      await adminSupabase.from('program_click_stats').select('*'),
      '클릭 통계 조회 실패',
    )
    cacheSet(cacheKey, data, 30000)
    res.json({ data })
  }),
)

// GET /api/clicks/stats/:slug — 단일 프로그램 클릭수
router.get(
  '/stats/:slug',
  asyncHandler(async (req, res) => {
    const { slug } = req.params
    const cacheKey = `clicks:stats:${slug}`
    const cached = cacheGet(cacheKey)
    if (cached) return res.json({ data: cached, cached: true })

    const result = await adminSupabase
      .from('program_click_stats')
      .select('click_count')
      .eq('slug', slug)
      .single()
    if (result.error?.code === 'PGRST116') {
      return res.status(404).json({ error: '프로그램을 찾을 수 없습니다.' })
    }
    const data = checkSupabase(result, '클릭 통계 조회 실패')
    cacheSet(cacheKey, data, 30000)
    res.json({ data })
  }),
)

export default router
