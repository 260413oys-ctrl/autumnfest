import { createClient } from '@supabase/supabase-js'
import type { Database } from '../../supabase/types/database'

/**
 * AutumnFest Supabase 클라이언트 (Astro)
 *
 * PUBLIC_ 접두사 환경변수를 사용해 빌드 시점(서버)과 런타임(브라우저) 모두에서 동작.
 * service_role 키는 절대 여기에 넣지 마세요.
 */
const url = import.meta.env.PUBLIC_SUPABASE_URL
const key = import.meta.env.PUBLIC_SUPABASE_ANON_KEY

if (!url || !key) {
  console.warn('[supabase] PUBLIC_SUPABASE_URL 또는 PUBLIC_SUPABASE_ANON_KEY 가 누락됨 — .env 확인')
}

// 빌드(SSR) 시점에는 Realtime이 필요 없음. Node 22+는 native WebSocket을
// 제공하지만, 그 이전 환경이나 일부 CI에서 안전하게 동작하도록 폴리필.
const isBrowser = typeof window !== 'undefined'
if (!isBrowser && typeof (globalThis as any).WebSocket === 'undefined') {
  // 빌드 타임에는 실제 Realtime 연결이 일어나지 않으므로 더미로 분.
  ;(globalThis as any).WebSocket = class {
    constructor() {}
    close() {}
    send() {}
  } as any
}

export const supabase = createClient<Database>(url, key, {
  auth: {
    persistSession: isBrowser,
    autoRefreshToken: isBrowser,
    detectSessionInUrl: isBrowser,
  },
})

// ── 타입 헬퍼 ──
export type Program      = Database['public']['Tables']['programs']['Row']
export type Booking      = Database['public']['Tables']['bookings']['Row']
export type Notice       = Database['public']['Tables']['notices']['Row']
export type Faq          = Database['public']['Tables']['faq']['Row']
export type Contact      = Database['public']['Tables']['contacts']['Row']
export type ProgramClick = Database['public']['Tables']['program_clicks']['Row']
export type ClickStat    = Database['public']['Views']['program_click_stats']['Row']
export type NewBooking   = Database['public']['Tables']['bookings']['Insert']
export type NewContact   = Database['public']['Tables']['contacts']['Insert']

// ── 빌드 타임 데이터 조회 (anon 가능) ──

export async function getPrograms(): Promise<Program[]> {
  const { data, error } = await supabase
    .from('programs')
    .select('*')
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function getFeaturedPrograms(): Promise<Program[]> {
  const { data, error } = await supabase
    .from('programs')
    .select('*')
    .eq('is_featured', true)
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

export async function getNotices(): Promise<Notice[]> {
  const { data, error } = await supabase
    .from('notices')
    .select('*')
    .order('is_pinned', { ascending: false })
    .order('published_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

export async function getFaqs(): Promise<Faq[]> {
  const { data, error } = await supabase
    .from('faq')
    .select('*')
    .order('category', { ascending: true })
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

// ── 클라이언트 사이드 헬퍼 ──

export async function recordProgramClick(slug: string, sessionId?: string): Promise<void> {
  const { error } = await supabase.rpc('record_program_click', {
    p_slug: slug,
    p_session_id: sessionId ?? null,
  })
  if (error) throw error
}

export async function getProgramClickStats(): Promise<ClickStat[]> {
  const { data, error } = await supabase
    .from('program_click_stats')
    .select('*')
  if (error) throw error
  return data ?? []
}
