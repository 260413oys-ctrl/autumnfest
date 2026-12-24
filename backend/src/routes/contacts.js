import { Router } from 'express'
import { adminSupabase } from '../lib/supabase.js'
import { asyncHandler, checkSupabase, ApiError } from '../lib/errors.js'

const router = Router()

// POST /api/contacts — 문의 제출 (익명 가능)
// 바디: { name, email, phone?, subject, message, user_id? }
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const { name, email, subject, message, phone, user_id } = req.body || {}

    // 입력 검증
    if (!name || !email || !subject || !message) {
      return res.status(400).json({
        error: 'name, email, subject, message 가 필요합니다.',
      })
    }
    if (typeof message !== 'string' || message.length > 5000) {
      return res.status(400).json({ error: 'message 는 5000자 이하여야 합니다.' })
    }
    // 간단한 이메일 형식 검증
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: '올바른 이메일 형식이 아닙니다.' })
    }

    // anon 키 모드: INSERT 후 SELECT는 anon에게 허용되지 않을 수 있으므로
    // returning 없이 insert만 수행 (RLS contacts_insert_public 정책으로 통과)
    const insertResult = await adminSupabase
      .from('contacts')
      .insert({
        name,
        email,
        phone: phone ?? '',
        subject,
        message,
        user_id: user_id ?? null,
        status: 'new',
      })
    if (insertResult.error) {
      throw new ApiError(502, '문의 등록 실패', {
        supabaseCode: insertResult.error.code,
        supabaseMessage: insertResult.error.message,
      })
    }
    // 성공 응답 (데이터 반환 없이 상태만)
    res.status(201).json({ ok: true, message: '문의가 등록되었습니다.' })
  }),
)

export default router
