import { defineConfig } from 'astro/config'

// AutumnFest — Astro 설정
// - 정적 마케팅 페이지 + 클라이언트 사이드 islands (카운트다운, 필터, 클릭 추적, FAQ 아코디언)
// - SSR/어댑터 불필요: 빌드 타임에 Supabase에서 fetch, 클라이언트에서 동적 인터랙션
export default defineConfig({
  output: 'static',
})
