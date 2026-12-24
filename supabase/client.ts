import { createClient } from '@supabase/supabase-js'
import type { Database } from './types/database'

/**
 * AutumnFest Supabase 클라이언트
 *
 * Project URL : https://axrlcntjzzqenawzbjct.supabase.co
 * Publishable key: 아래 SUPABASE_KEY 환경변수로 주입 (노출에 안전한 키).
 *   - 권장: sb_publishable__... 형식의 최신 publishable key
 *   - 호환: legacy anon key (JWT 기반)
 * service_role 키는 절대 브라우저에 노출하지 마세요 — 서버/Edge Function 전용.
 */
const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL ?? process.env?.SUPABASE_URL ?? ''
const SUPABASE_KEY =
  import.meta.env?.VITE_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env?.VITE_SUPABASE_ANON_KEY ??
  process.env?.SUPABASE_PUBLISHABLE_KEY ??
  process.env?.SUPABASE_ANON_KEY ??
  ''

if (!SUPABASE_URL || !SUPABASE_KEY) {
  // 브라우저 환경에서 즉시 실패하지 않도록 콘솔로만 경고.
  // Vite: .env.local 에 VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY 추가.
  console.warn('[supabase] URL 또는 publishable key가 누락되었습니다. .env 값을 확인하세요.')
}

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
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

// ── 공개 콘텐츠 조회 (anon 가능) ──

/** 하이라이트 카드용: 히어로 아래 3종 + 노출 순서 */
export async function getFeaturedPrograms(): Promise<Program[]> {
  const { data, error } = await supabase
    .from('programs')
    .select('*')
    .eq('is_featured', true)
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

/** 발행된 공지사항 (핀먼저, 최신순) */
export async function getNotices(): Promise<Notice[]> {
  const { data, error } = await supabase
    .from('notices')
    .select('*')
    .order('is_pinned', { ascending: false })
    .order('published_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

/** FAQ (카테고리/순서) */
export async function getFaqs(): Promise<Faq[]> {
  const { data, error } = await supabase
    .from('faq')
    .select('*')
    .order('category', { ascending: true })
    .order('sort_order', { ascending: true })
  if (error) throw error
  return data ?? []
}

// ── 인증 필요 ──

/** 로그인 사용자 본인의 예매 목록 */
export async function getMyBookings(): Promise<Booking[]> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('로그인이 필요합니다.')
  const { data, error } = await supabase
    .from('bookings')
    .select('*, program:programs(*)')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}

/** 예매 생성 — user_id는 RLS가 auth.uid()로 강제하므로 생략 가능 */
export async function createBooking(input: Omit<NewBooking, 'user_id'>): Promise<Booking> {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('로그인이 필요합니다.')
  const { data, error } = await supabase
    .from('bookings')
    .insert({ ...input, user_id: user.id })
    .select()
    .single()
  if (error) throw error
  return data
}

/** 예매 취소 — 본인 소유만(행위 후 24시간 전 권장) */
export async function cancelBooking(id: string): Promise<void> {
  const { error } = await supabase
    .from('bookings')
    .update({ status: 'cancelled' })
    .eq('id', id)
  if (error) throw error
}

// ── 문의 (익명도 가능) ──

export async function submitContact(input: NewContact): Promise<Contact> {
  const { data, error } = await supabase
    .from('contacts')
    .insert(input)
    .select()
    .single()
  if (error) throw error
  return data
}

// ── 카드 클릭 추적 (익명 가능) ──

/**
 * 카드 클릭 기록 — slug만 전달하면 서버측(security definer RPC)이 program_id를 매핑해 삽입.
 * @param slug  programs.slug (예: 'food-market')
 * @param sessionId  선택적으로 전달하면 세션별 중복 억제/분석에 사용
 */
export async function recordProgramClick(slug: string, sessionId?: string): Promise<void> {
  const { error } = await supabase.rpc('record_program_click', {
    p_slug: slug,
    p_session_id: sessionId ?? null,
  })
  if (error) throw error
}

/**
 * 프로그램별 클릭수 집계 조회 (인기순 정렬).
 * program_click_stats 뷰에서 모든 프로그램(클릭 0 포함)을 반환.
 */
export async function getProgramClickStats(): Promise<ClickStat[]> {
  const { data, error } = await supabase
    .from('program_click_stats')
    .select('*')
  if (error) throw error
  return data ?? []
}

/** 단일 프로그램의 클릭수만 가져오기 */
export async function getProgramClickCount(slug: string): Promise<number> {
  const { data, error } = await supabase
    .from('program_click_stats')
    .select('click_count')
    .eq('slug', slug)
    .single()
  if (error) throw error
  return data?.click_count ?? 0
}
