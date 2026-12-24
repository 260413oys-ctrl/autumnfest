import { Router } from 'express'
import { adminSupabase } from '../lib/supabase.js'
import { cacheGet, cacheSet, cacheInvalidatePattern } from '../lib/cache.js'
import { asyncHandler, checkSupabase } from '../lib/errors.js'

const router = Router()

// GET /api/programs — 전체 프로그램 (필터링, 캐싱)
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { category, featured } = req.query
    const cacheKey = `programs:${category ?? 'all'}:${featured ?? 'all'}`
    const cached = cacheGet(cacheKey)
    if (cached) return res.json({ data: cached, cached: true })

    let query = adminSupabase
      .from('programs')
      .select('*')
      .order('sort_order', { ascending: true })

    if (category) {
      const valid = ['performance', 'food', 'experience']
      if (!valid.includes(category)) {
        return res.status(400).json({ error: `잘못된 카테고리: ${category}` })
      }
      query = query.eq('category', category)
    }
    if (featured === 'true') query = query.eq('is_featured', true)

    const data = checkSupabase(await query, '프로그램 조회 실패')
    cacheSet(cacheKey, data, 60000)
    res.json({ data })
  }),
)

// GET /api/programs/:slug — 단일 프로그램
router.get(
  '/:slug',
  asyncHandler(async (req, res) => {
    const { slug } = req.params
    const cacheKey = `programs:${slug}`
    const cached = cacheGet(cacheKey)
    if (cached) return res.json({ data: cached, cached: true })

    const result = await adminSupabase
      .from('programs')
      .select('*')
      .eq('slug', slug)
      .single()
    if (result.error?.code === 'PGRST116') {
      return res.status(404).json({ error: '프로그램을 찾을 수 없습니다.' })
    }
    const data = checkSupabase(result, '프로그램 조회 실패')
    cacheSet(cacheKey, data, 60000)
    res.json({ data })
  }),
)

// POST /api/programs — 생성 (admin 전용 — TODO: 인증 미들웨어 추가)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const data = checkSupabase(
      await adminSupabase.from('programs').insert(req.body).select().single(),
      '프로그램 생성 실패',
    )
    cacheInvalidatePattern('programs:')
    res.status(201).json({ data })
  }),
)

export default router
