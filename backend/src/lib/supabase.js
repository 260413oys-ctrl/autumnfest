import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const url = process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_KEY

if (!url || !serviceKey) {
  console.error('[supabase] SUPABASE_URL 또는 SUPABASE_SERVICE_KEY 가 누놔됨 — .env 확인')
  console.error('[supabase] URL:', url ? '설정됨' : '누락', '| SERVICE_KEY:', serviceKey ? '설정됨' : '누락')
  process.exit(1)
}

// service_role 키로 클라이언트 생성 — RLS 우회, 모든 테이블 접근 가능
// 절대 브라우저에 노출하지 마세요.
export const adminSupabase = createClient(url, serviceKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

// 읽기 전용 공개 클라이언트 (anon 권한 — RLS 적용)
// 클릭 추적 등 공개 호출에 사용
export const anonSupabase = createClient(url, process.env.SUPABASE_ANON_KEY ?? '', {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

export const SUPABASE_URL = url
