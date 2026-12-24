import { createClient } from '@supabase/supabase-js'
import dotenv from 'dotenv'

dotenv.config()

const url = process.env.SUPABASE_URL
const serviceKey = process.env.SUPABASE_SERVICE_KEY
const anonKey = process.env.SUPABASE_ANON_KEY

if (!url) {
  console.error('[supabase] SUPABASE_URL 이 누락됨 — .env 확인')
  process.exit(1)
}

if (!serviceKey && !anonKey) {
  console.error('[supabase] SUPABASE_SERVICE_KEY 또는 SUPABASE_ANON_KEY 가 필요함')
  process.exit(1)
}

// service_role 키가 있으면 RLS 우회 가능 (모든 작업 수행)
// 없으면 anon 키로 fallback — RLS 정책 적용 상태로 동작
const effectiveKey = serviceKey || anonKey
const usingServiceRole = !!serviceKey

if (usingServiceRole) {
  console.log('[supabase] service_role 키 사용 — RLS 우회 모드')
} else {
  console.log('[supabase] anon 키 사용 — RLS 적용 모드 (공개 API만 동작)')
}

// 메인 클라이언트 (service_role 있으면 RLS 우회, 없으면 anon)
export const adminSupabase = createClient(url, effectiveKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

// anon 전용 클라이언트 (공개 호출)
export const anonSupabase = createClient(url, anonKey || effectiveKey, {
  auth: {
    persistSession: false,
    autoRefreshToken: false,
  },
})

// 사용자 JWT 토큰으로 임시 클라이언트 생성 (예매 등 인증 필요 작업)
// RLS가 authenticated 정책을 통해 사용자 작업을 허용
export function createUserClient(accessToken) {
  return createClient(url, anonKey || effectiveKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  })
}

export const SUPABASE_URL = url
export const hasServiceRole = usingServiceRole
