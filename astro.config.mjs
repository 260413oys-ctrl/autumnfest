import { defineConfig } from 'astro/config'

// AutumnFest — Astro 설정
// - 정적 마케팅 페이지 + 클라이언트 사이드 islands
// - GitHub Pages 배포: repository 이름을 base path로 사용
//   루트 도메인(user.github.io) 배포면 base를 '/'로 두세요.
const GITHUB_REPOSITORY = process.env.GITHUB_REPOSITORY ?? ''
// 형태: 'owner/repo' — repo가 'owner.github.io'가 아니면 '/repo/' 사용
const repo = GITHUB_REPOSITORY.split('/')[1] ?? ''
const isRootDomain = repo.endsWith('.github.io')
const site = isRootDomain
  ? `https://${repo}`
  : GITHUB_REPOSITORY
    ? `https://${GITHUB_REPOSITORY.split('/')[0]}.github.io/${repo}`
    : undefined

export default defineConfig({
  output: 'static',
  // GitHub Pages에 배포될 때 base URL — 빌드 환경변수가 없으면 로컬 개발은 '/'
  site,
  base: site ? (isRootDomain ? '/' : `/${repo}/`) : '/',
})
