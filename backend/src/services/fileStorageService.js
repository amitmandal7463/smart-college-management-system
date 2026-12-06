const { randomUUID } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')

const signatures = {
  'application/pdf': Buffer.from('%PDF-'),
  'image/png': Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
}

function hasValidSignature(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) return false
  const signature = signatures[file.mimetype]
  if (signature) return file.buffer.subarray(0, signature.length).equals(signature)
  return file.mimetype === 'image/jpeg' &&
    file.buffer.length >= 3 &&
    file.buffer[0] === 0xff &&
    file.buffer[1] === 0xd8 &&
    file.buffer[2] === 0xff
}

function extensionFor(file) {
  if (file.mimetype === 'application/pdf') return '.pdf'
  if (file.mimetype === 'image/png') return '.png'
  return '.jpg'
}

async function storeAttachment(file, subdirectory) {
  if (!hasValidSignature(file)) {
    const error = new Error('Uploaded attachment does not match its file type')
    error.status = 400
    throw error
  }

  const directory = path.resolve(__dirname, '../uploads', subdirectory)
  await fs.mkdir(directory, { recursive: true })
  const filename = `${randomUUID()}${extensionFor(file)}`
  const filepath = path.join(directory, filename)
  await fs.writeFile(filepath, file.buffer, { flag: 'wx' })
  return { filepath, url: `/uploads/${subdirectory}/${filename}` }
}

async function removeStoredFile(filepath) {
  if (!filepath) return
  try {
    await fs.unlink(filepath)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

function storedFilePath(url, subdirectory) {
  const filename = path.basename(url || '')
  if (!filename || filename === '.' || filename === path.sep) return null
  return path.resolve(__dirname, '../uploads', subdirectory, filename)
}

module.exports = {
  hasValidSignature,
  storeAttachment,
  removeStoredFile,
  storedFilePath,
}
