import { Router } from 'express'
import { adminSupabase, createUserClient, hasServiceRole } from '../lib/supabase.js'
import { asyncHandler, checkSupabase } from '../lib/errors.js'

const router = Router()

// POST /api/bookings — 예매 생성 (인증: Bearer JWT)
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: '로그인이 필요합니다.' })
    }
    const accessToken = authHeader.substring(7)

    // 사용자 조회 — service_role이면 토큰 없이도 가능, 아니면 토큰 필요
    const { data: userData, error: userErr } = await adminSupabase.auth.getUser(
      hasServiceRole ? accessToken : undefined,
    )
    if (userErr || !userData.user) {
      // service_role이 없으면 사용자 토큰으로 재시도
      if (!hasServiceRole) {
        const userClient = createUserClient(accessToken)
        const { data: uData, error: uErr } = await userClient.auth.getUser()
        if (uErr || !uData.user) {
          return res.status(401).json({ error: '유효하지 않은 토큰입니다.' })
        }
        return createBookingWithUserClient(userClient, uData.user.id, req.body, res)
      }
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

    // service_role이 있으면 직접 삽입, 없으면 사용자 토큰으로 RLS 통과
    if (hasServiceRole) {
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
      return res.status(201).json({ data })
    }

    // anon 모드: 사용자 토큰으로 클라이언트 생성 후 삽입 (RLS authenticated 정책 통과)
    const userClient = createUserClient(accessToken)
    const data = checkSupabase(
      await userClient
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

// 사용자 클라이언트로 예매 생성 (헬퍼)
async function createBookingWithUserClient(userClient, userId, body, res) {
  const { program_id, booking_date, quantity, contact_name, contact_phone } = body || {}
  if (!program_id || !booking_date) {
    return res.status(400).json({ error: 'program_id, booking_date 가 필요합니다.' })
  }
  const qty = Number(quantity) || 1
  if (qty < 1 || qty > 10) {
    return res.status(400).json({ error: '수량은 1~10 사이여야 합니다.' })
  }
  const data = checkSupabase(
    await userClient
      .from('bookings')
      .insert({
        program_id,
        booking_date,
        quantity: qty,
        contact_name: contact_name ?? '',
        contact_phone: contact_phone ?? '',
        user_id: userId,
        status: 'confirmed',
      })
      .select('*, program:programs(*)')
      .single(),
    '예매 생성 실패',
  )
  res.status(201).json({ data })
}

// GET /api/bookings — 본인 예매 목록
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const authHeader = req.headers.authorization
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ error: '로그인이 필요합니다.' })
    }
    const accessToken = authHeader.substring(7)

    // 사용자 토큰으로 클라이언트 생성 (RLS가 본인 예매만 반환)
    const userClient = createUserClient(accessToken)
    const { data, error } = await userClient
      .from('bookings')
      .select('*, program:programs(*)')
      .order('created_at', { ascending: false })

    if (error) {
      // 토큰이 유효하지 않으면 사용자 조회 실패
      const { error: userErr } = await userClient.auth.getUser()
      if (userErr) {
        return res.status(401).json({ error: '유효하지 않은 토큰입니다.' })
      }
      throw error
    }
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
    const { id } = req.params

    // 사용자 토큰으로 클라이언트 생성
    const userClient = createUserClient(accessToken)

    // 본인 예매 조회 (RLS가 자동으로 user_id 필터링)
    const { data: booking, error: findErr } = await userClient
      .from('bookings')
      .select('id, status')
      .eq('id', id)
      .single()

    if (findErr || !booking) {
      return res.status(404).json({ error: '본인 예매를 찾을 수 없습니다.' })
    }
    if (booking.status === 'cancelled') {
      return res.status(409).json({ error: '이미 취소된 예매입니다.' })
    }

    // RLS가 본인 예매만 업데이트 허용
    const { error: updateErr } = await userClient
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', id)

    if (updateErr) {
      return res.status(500).json({ error: '예매 취소 실패', details: updateErr.message })
    }
    res.json({ ok: true })
  }),
)

export default router
