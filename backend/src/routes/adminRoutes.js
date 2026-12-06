const express = require('express')
const authMiddleware = require('../middlewares/authMiddleware')
const { authorizeRoles } = require('../middlewares/roleMiddleware')
const departments = require('../controllers/adminDepartmentController')
const subjects = require('../controllers/adminSubjectController')
const users = require('../controllers/adminUserController')

const router = express.Router()

router.use(authMiddleware, authorizeRoles('admin'))

router.get('/departments', departments.listDepartments)
router.post('/departments', departments.createDepartment)
router.put('/departments/:id', departments.updateDepartment)
router.delete('/departments/:id', departments.deleteDepartment)

router.get('/subjects', subjects.listSubjects)
router.post('/subjects', subjects.createSubject)
router.put('/subjects/:id', subjects.updateSubject)
router.delete('/subjects/:id', subjects.deleteSubject)

router.get('/users', users.listUsers)
router.post('/users', users.createUser)
router.put('/users/:id', users.updateUser)
router.delete('/users/:id', users.deactivateUser)

module.exports = router
