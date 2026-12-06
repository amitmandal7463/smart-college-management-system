const multer = require('multer')
const path = require('node:path')

const allowedTypes = {
  'image/jpeg': new Set(['.jpg', '.jpeg']),
  'image/png': new Set(['.png']),
  'image/webp': new Set(['.webp']),
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter(req, file, callback) {
    const extensions = allowedTypes[file.mimetype]
    const extension = path.extname(file.originalname).toLowerCase()
    if (!extensions || !extensions.has(extension)) {
      return callback(new Error('Profile photo must be a JPG, JPEG, PNG, or WebP image'))
    }
    return callback(null, true)
  },
})

function uploadAvatar(req, res, next) {
  upload.single('avatar')(req, res, (error) => {
    if (!error) return next()

    if (error instanceof multer.MulterError) {
      return res.status(error.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: error.message })
    }

    return res.status(400).json({ error: error.message })
  })
}

module.exports = uploadAvatar
