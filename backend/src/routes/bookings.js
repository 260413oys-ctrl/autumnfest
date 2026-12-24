import { Router } from 'express'
import { adminSupabase } from '../lib/supabase.js'
import { asyncHandler, checkSupabase } from '../lib/errors.js'

const router = Router()

// POST /api/bookings — 예매 생성 (인증: Bearer JWT → user_id 추출)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: '로그인이 필요합니다.' })
    }
    const accessToken = authHeader.substring(7)

    // 클라이언트 전달 토큰으로 사용자 조회
    const { data: userData, error: userErr } = await adminSupabase.auth.getUser(accessToken)
    if (userErr || !userData.user) {
      return res.status(401).json({ error: '유효하지 않은 토큰입니다.' })
    }

    const { program_id, booking_date, quantity, contact_name, contact_phone } = req.body || {}

    // 입력 검증
    if (!program_id || !booking_date) {
      return res.status(400).json({ error: 'program_id, booking_date 가 필요합니다.' })
    }
    const qty = Number(quantity) || 1
    if (qty < 1 || qty > 10) {
      return res.status(400).json({ error: '수량은 1~10 사이여야 합니다.' })
    }

    // service_role로 직접 삽입 (RLS 우회 — 서버가 인증 검증을 담당)
    const data = checkSupabase(
      await adminSupabase
        .from('bookings')
        .insert({
          program_id,
          booking_date,
          quantity: qty,
          contact_name: contact_name ?? '',
          contact_phone: contact_phone ?? '',
          user_id: userData.user.id,
          status: 'confirmed',
        })
        .select('*, program:programs(*)')
        .single(),
      '예매 생성 실패',
    )
    res.status(201).json({ data })
  }),
)

// GET /api/bookings — 본인 예매 목록
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: '로그인이 필요합니다.' })
    }
    const accessToken = authHeader.substring(7)

    const { data: userData, error: userErr } = await adminSupabase.auth.getUser(accessToken)
    if (userErr || !userData.user) {
      return res.status(401).json({ error: '유효하지 않은 토큰입니다.' })
    }

    const data = checkSupabase(
      await adminSupabase
        .from('bookings')
        .select('*, program:programs(*)')
        .eq('user_id', userData.user.id)
        .order('created_at', { ascending: false }),
      '예매 목록 조회 실패',
    )
    res.json({ data })
  }),
)

// PATCH /api/bookings/:id/cancel — 예매 취소 (본인만)
router.patch(
  '/:id/cancel',
  asyncHandler(async (req, res) => {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: '로그인이 필요합니다.' })
    }
    const accessToken = authHeader.substring(7)

    const { data: userData, error: userErr } = await adminSupabase.auth.getUser(accessToken)
    if (userErr || !userData.user) {
      return res.status(401).json({ error: '유효하지 않은 토큰입니다.' })
    }

    const { id } = req.params
    // 소유자 검증 후 취소
    const { data: booking } = await adminSupabase
      .from('bookings')
      .select('user_id, status')
      .eq('id', id)
      .single()
    if (!booking) {
      return res.status(404).json({ error: '예매를 찾을 수 없습니다.' })
    }
    if (booking.user_id !== userData.user.id) {
      return res.status(403).json({ error: '본인 예매만 취소할 수 있습니다.' })
    }
    if (booking.status === 'cancelled') {
      return res.status(409).json({ error: '이미 취소된 예매입니다.' })
    }

    checkSupabase(
      await adminSupabase.from('bookings').update({ status: 'cancelled' }).eq('id', id),
      '예매 취소 실패',
    )
    res.json({ ok: true })
  }),
)

export default router
