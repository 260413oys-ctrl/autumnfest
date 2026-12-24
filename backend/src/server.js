import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import morgan from 'morgan'
import rateLimit from 'express-rate-limit'
import dotenv from 'dotenv'

import programsRouter from './routes/programs.js'
import noticesRouter from './routes/notices.js'
import faqRouter from './routes/faq.js'
import clicksRouter from './routes/clicks.js'
import bookingsRouter from './routes/bookings.js'
import contactsRouter from './routes/contacts.js'
import { errorHandler } from './lib/errors.js'

dotenv.config()

const app = express()
const PORT = process.env.PORT || 8080
const NODE_ENV = process.env.NODE_ENV || 'production'

// ── 미들웨어 ──
app.use(helmet())
app.use(express.json({ limit: '100kb' }))
app.use(morgan(NODE_ENV === 'production' ? 'combined' : 'dev'))

// CORS — 프론트엔드 도메인만 허용
const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean)
app.use(
  cors({
    origin: (origin, cb) => {
      // same-origin / curl (origin 없음) 허용
      if (!origin || allowedOrigins.length === 0 || allowedOrigins.includes(origin)) {
        return cb(null, true)
      }
      cb(new Error(`CORS 차단: ${origin}`))
    },
  }),
)

// Rate limiting — IP별 분당 요청 제한
const limiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 60000,
  max: Number(process.env.RATE_LIMIT_MAX) || 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: '요청이 너무 많습니다. 잠시 후 다시 시도해주세요.' },
})
app.use('/api', limiter)

// ── 라우터 ──
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'autumnfest-backend',
    env: NODE_ENV,
    timestamp: new Date().toISOString(),
  })
})

app.get('/', (req, res) => {
  res.json({
    name: 'AutumnFest API',
    version: '1.0.0',
    endpoints: {
      programs: '/api/programs',
      notices: '/api/notices',
      faq: '/api/faq',
      clicks: '/api/clicks (POST), /api/clicks/stats',
      bookings: '/api/bookings (GET, POST)',
      contacts: '/api/contacts (POST)',
      health: '/health',
    },
  })
})

app.use('/api/programs', programsRouter)
app.use('/api/notices', noticesRouter)
app.use('/api/faq', faqRouter)
app.use('/api/clicks', clicksRouter)
app.use('/api/bookings', bookingsRouter)
app.use('/api/contacts', contactsRouter)

// 404
app.use((req, res) => {
  res.status(404).json({ error: '경로를 찾을 수 없습니다.', path: req.path })
})

// 에러 핸들러
app.use(errorHandler)

app.listen(PORT, () => {
  console.log(`[autumnfest-backend] ${NODE_ENV} 모드 — http://localhost:${PORT}`)
  console.log(`[autumnfest-backend] 헬스 체크: http://localhost:${PORT}/health`)
})
