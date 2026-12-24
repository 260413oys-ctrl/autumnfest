// 간단한 인메모리 캐시 — 짧은 TTL로 Supabase 호출 감소
// 프로덕션에서는 Redis 등으로 교체 권장

const cache = new Map()

export function cacheGet(key) {
  const entry = cache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    cache.delete(key)
    return null
  }
  return entry.value
}

export function cacheSet(key, value, ttlMs = 60000) {
  cache.set(key, { value, expiresAt: Date.now() + ttlMs })
}

export function cacheInvalidate(key) {
  cache.delete(key)
}

// 패턴 기반 무효화 (예: 'programs:*')
export function cacheInvalidatePattern(pattern) {
  for (const key of cache.keys()) {
    if (key.startsWith(pattern)) cache.delete(key)
  }
}
