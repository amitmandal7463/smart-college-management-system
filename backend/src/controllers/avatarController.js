const { randomUUID } = require('node:crypto')
const fs = require('node:fs/promises')
const path = require('node:path')
const { User } = require('../models')

const avatarDirectory = path.resolve(__dirname, '../../uploads/avatars')
const allowedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp'])

function hasValidImageSignature(file) {
  if (!file || !Buffer.isBuffer(file.buffer)) return false

  if (file.mimetype === 'image/jpeg') {
    return file.buffer.length >= 3 &&
      file.buffer[0] === 0xff &&
      file.buffer[1] === 0xd8 &&
      file.buffer[2] === 0xff
  }
  if (file.mimetype === 'image/png') {
    return file.buffer.subarray(0, 8).equals(
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    )
  }
  return file.mimetype === 'image/webp' &&
    file.buffer.length >= 12 &&
    file.buffer.toString('ascii', 0, 4) === 'RIFF' &&
    file.buffer.toString('ascii', 8, 12) === 'WEBP'
}

function extensionFor(file) {
  if (file.mimetype === 'image/jpeg') return '.jpg'
  if (file.mimetype === 'image/png') return '.png'
  return '.webp'
}

function isStoredAvatarName(filename) {
  return typeof filename === 'string' &&
    path.basename(filename) === filename &&
    allowedExtensions.has(path.extname(filename).toLowerCase())
}

async function removeAvatar(filename) {
  if (!isStoredAvatarName(filename)) return
  try {
    await fs.unlink(path.join(avatarDirectory, filename))
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
}

async function uploadAvatarImage(req, res, next) {
  if (!req.file) {
    return res.status(400).json({ error: 'Choose a profile photo to upload' })
  }
  if (!hasValidImageSignature(req.file)) {
    return res.status(400).json({ error: 'Uploaded file contents do not match a supported image type' })
  }

  let newFilename
  try {
    const user = await User.findByPk(req.user.id)
    if (!user || !user.isActive) {
      return res.status(401).json({ error: 'Invalid or inactive user' })
    }

    await fs.mkdir(avatarDirectory, { recursive: true })
    newFilename = `${user.id}-${randomUUID()}${extensionFor(req.file)}`
    await fs.writeFile(
      path.join(avatarDirectory, newFilename),
      req.file.buffer,
      { flag: 'wx' },
    )

    const previousFilename = user.avatarUrl
    try {
      await user.update({ avatarUrl: newFilename })
    } catch (error) {
      await removeAvatar(newFilename)
      throw error
    }

    if (previousFilename && previousFilename !== newFilename) {
      try {
        await removeAvatar(previousFilename)
      } catch (error) {
        console.error('Unable to remove a replaced profile photo:', error.message)
      }
    }

    return res.json({
      message: 'Profile photo updated successfully',
      user: {
        id: user.id,
        avatar_url: `/api/auth/avatar/${user.id}`,
      },
    })
  } catch (error) {
    if (newFilename) {
      try {
        await removeAvatar(newFilename)
      } catch (cleanupError) {
        console.error('Unable to remove an incomplete profile photo:', cleanupError.message)
      }
    }
    return next(error)
  }
}

async function getAvatar(req, res, next) {
  const userId = Number(req.params.userId)
  if (!Number.isSafeInteger(userId) || userId < 1) {
    return res.status(400).json({ error: 'Invalid user id' })
  }
  if (userId !== req.user.id) {
    return res.status(403).json({ error: 'You can only view your own profile photo' })
  }

  try {
    const user = await User.findByPk(userId, {
      attributes: ['id', 'avatarUrl', 'isActive'],
    })
    if (!user || !user.isActive) {
      return res.status(404).json({ error: 'Profile not found' })
    }
    if (!isStoredAvatarName(user.avatarUrl)) {
      return res.status(404).json({ error: 'No profile photo is available' })
    }

    const filepath = path.join(avatarDirectory, user.avatarUrl)
    try {
      await fs.access(filepath)
    } catch (error) {
      if (error.code === 'ENOENT') {
        return res.status(404).json({ error: 'Profile photo is unavailable' })
      }
      throw error
    }

    res.set('Cache-Control', 'private, no-store')
    res.type(path.extname(user.avatarUrl))
    return res.sendFile(filepath, (error) => {
      if (error && !res.headersSent) next(error)
    })
  } catch (error) {
    return next(error)
  }
}

module.exports = { uploadAvatarImage, getAvatar }
