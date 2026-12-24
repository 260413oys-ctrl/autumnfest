// Express 라우터간 공유하는 에러 처리 헬퍼

export class ApiError extends Error {
  constructor(statusCode, message, details) {
    super(message)
    this.statusCode = statusCode
    this.details = details
  }
}

// Supabase 응답을 검사하고 에러를 throw
export function checkSupabase(result, defaultMessage = 'Supabase 쿼리 실패') {
  if (result.error) {
    throw new ApiError(502, defaultMessage, {
      supabaseCode: result.error.code,
      supabaseMessage: result.error.message,
    })
  }
  return result.data
}

// 에러 미들웨어 — 모든 라우터에서 throw 된 ApiError 처리
export function errorHandler(err, req, res, next) {
  if (err instanceof ApiError) {
    return res.status(err.statusCode).json({
      error: err.message,
      ...(err.details ? { details: err.details } : {}),
    })
  }
  console.error('[unhandled]', err)
  res.status(500).json({ error: '서버 내부 오류가 발생했습니다.' })
}

// async 라우터 핸들러 래퍼 — try/catch 대신 에러 자동 전파
export function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next)
}
