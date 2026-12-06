const express = require('express')
const cors = require('cors')
const helmet = require('helmet')
const sequelize = require('./config/db')
const authRoutes = require('./routes/authRoutes')
const adminRoutes = require('./routes/adminRoutes')
const attendanceRoutes = require('./routes/attendanceRoutes')
const absentAppealRoutes = require('./routes/absentAppealRoutes')
const noticeRoutes = require('./routes/noticeRoutes')
const holidayRoutes = require('./routes/holidayRoutes')
const compulsoryWorkRoutes = require('./routes/compulsoryWorkRoutes')
const midtermMarkRoutes = require('./routes/midtermMarkRoutes')
const examSheetRoutes = require('./routes/examSheetRoutes')
const examSeatingRoutes = require('./routes/examSeatingRoutes')
const notificationRoutes = require('./routes/notificationRoutes')
const errorHandler = require('./middlewares/errorHandler')

const app = express()

app.use(helmet())
const corsOrigin =
  process.env.CORS_ORIGIN?.trim() ||
  process.env.FRONTEND_URL?.trim() ||
  'http://localhost:5173'
app.use(cors({ origin: corsOrigin }))
app.use(express.json())
app.use(express.urlencoded({ extended: true }))

app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/attendance', attendanceRoutes)
app.use('/api/appeals', absentAppealRoutes)
app.use('/api/notices', noticeRoutes)
app.use('/api/holidays', holidayRoutes)
app.use('/api/compulsory-works', compulsoryWorkRoutes)
app.use('/api/midterm-marks', midtermMarkRoutes)
app.use('/api/exam-sheets', examSheetRoutes)
app.use('/api/exam-seatings', examSeatingRoutes)
app.use('/api/notifications', notificationRoutes)

app.get('/api/health', async (req, res, next) => {
  try {
    await sequelize.authenticate()
    return res.status(200).json({ status: 'ok', database: 'connected' })
  } catch (error) {
    return next(error)
  }
})

app.use(errorHandler)

module.exports = app
