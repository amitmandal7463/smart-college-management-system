const multer = require('multer')
const path = require('node:path')

const allowedTypes = {
  'application/pdf': new Set(['.pdf']),
  'image/jpeg': new Set(['.jpg', '.jpeg']),
  'image/png': new Set(['.png']),
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    const extensions = allowedTypes[file.mimetype]
    const extension = path.extname(file.originalname).toLowerCase()
    if (!extensions || !extensions.has(extension)) {
      return callback(new Error('Attachment must be a PDF, JPG, or PNG file'))
    }
    return callback(null, true)
  },
})

function uploadAttachment(req, res, next) {
  upload.single('attachment')(req, res, (error) => {
    if (!error) return next()

    if (error instanceof multer.MulterError) {
      return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.message })
    }

    return res.status(400).json({ error: error.message })
  })
}

module.exports = uploadAttachment
