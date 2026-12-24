import { Router } from 'express'
import { adminSupabase } from '../lib/supabase.js'
import { asyncHandler, checkSupabase } from '../lib/errors.js'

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

    const data = checkSupabase(
      await adminSupabase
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
        .select()
        .single(),
      '문의 등록 실패',
    )
    res.status(201).json({ data })
  }),
)

export default router
