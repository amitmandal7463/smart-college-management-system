'use strict'

const fs = require('node:fs')
const path = require('node:path')
const bcrypt = require('bcryptjs')
const readXlsxFile = require('read-excel-file/node')
const { QueryTypes } = require('sequelize')
const { sequelize, Department, User } = require('../src/models')

const collegeName = 'Lakshmi Narain College of Technology Excellence (LNCTE), Bhopal'
const enrollmentPattern = /^[0-9]{4}[A-Z]{2}[0-9]{6}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const projectRoot = path.resolve(__dirname, '../..')
const expectedWorkbookName = '@@TNP Data Format  LNCTE CSE 2024-2028 Batch (Responses)@@.xlsx'
const sheetNames = ['Form Responses 1', 'Sheet1']

function findWorkbook(argument) {
  if (argument) {
    const workbookPath = path.resolve(process.cwd(), argument)
    if (!fs.existsSync(workbookPath) || !fs.statSync(workbookPath).isFile()) {
      throw new Error(`Excel workbook not found: ${workbookPath}`)
    }
    return workbookPath
  }

  const expectedPath = path.join(projectRoot, expectedWorkbookName)
  if (fs.existsSync(expectedPath)) {
    return expectedPath
  }

  const workbookName = fs.readdirSync(projectRoot).find((name) => {
    const normalized = name.toLowerCase()
    return normalized.endsWith('.xlsx') &&
      normalized.includes('tnp data format') &&
      normalized.includes('lncte cse 2024-2028 batch (responses)')
  })

  if (!workbookName) {
    throw new Error(`Workbook not found in project root: ${expectedWorkbookName}`)
  }
  return path.join(projectRoot, workbookName)
}

function normalizeHeader(value) {
  return String(value || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '')
}

function readSheet(workbook, worksheetName) {
  const worksheet = workbook.find(
    (sheet) => sheet.sheet.toLowerCase() === worksheetName.toLowerCase(),
  )
  if (!worksheet) {
    throw new Error(`Required worksheet "${worksheetName}" is missing`)
  }

  let headerRowIndex = -1
  let headers = []
  for (let rowIndex = 0; rowIndex < worksheet.data.length; rowIndex += 1) {
    const rowHeaders = worksheet.data[rowIndex].map(normalizeHeader)
    if (
      rowHeaders.includes('enrollmentno') &&
      rowHeaders.includes('studentname') &&
      rowHeaders.includes('emailidonlygmailid')
    ) {
      headerRowIndex = rowIndex
      headers = rowHeaders
      break
    }
  }

  let enrollmentIndex
  let nameIndex
  let emailIndex
  let dataRows

  if (headerRowIndex >= 0) {
    headers = worksheet.data[headerRowIndex].map(normalizeHeader)
    enrollmentIndex = headers.indexOf('enrollmentno')
    nameIndex = headers.indexOf('studentname')
    emailIndex = headers.indexOf('emailidonlygmailid')
    dataRows = worksheet.data.slice(headerRowIndex + 1)
  } else if (worksheetName.toLowerCase() === 'sheet1') {
    const students = []
    let enrollmentRowsFound = 0
    for (const row of worksheet.data) {
      row.forEach((value, columnIndex) => {
        const rollNumber = String(value || '').trim().toUpperCase()
        if (!enrollmentPattern.test(rollNumber)) {
          return
        }

        enrollmentRowsFound += 1
        const studentName = String(row[columnIndex + 5] || '').trim() ||
          `LNCTE Student (${rollNumber})`
        const sourceEmail = row
          .map((cell) => String(cell || '').trim())
          .find((cell) => emailPattern.test(cell))
        const email = sourceEmail
          ? sourceEmail.toLowerCase()
          : `${rollNumber.toLowerCase()}@lncte.test`

        students.push({ rollNumber, name: studentName, email })
      })
    }

    if (!enrollmentRowsFound) {
      throw new Error('No valid enrollment numbers were found in worksheet "Sheet1"')
    }
    return students
  } else {
    throw new Error(`Required student columns were not found in worksheet "${worksheetName}"`)
  }

  const students = []

  for (const row of dataRows) {
    const rollNumber = String(row[enrollmentIndex] || '').trim().toUpperCase()
    if (!enrollmentPattern.test(rollNumber)) {
      continue
    }

    const studentName = String(row[nameIndex] || '').trim() ||
      `LNCTE Student (${rollNumber})`
    const sourceEmail = String(row[emailIndex] || '').trim().toLowerCase()
    const email = sourceEmail || `${rollNumber.toLowerCase()}@lncte.test`

    students.push({ rollNumber, name: studentName, email })
  }

  return students
}

async function main() {
  const workbookPath = findWorkbook(process.argv[2])
  const workbook = await readXlsxFile(workbookPath)
  const studentsByRollNumber = new Map()

  for (const sheetName of sheetNames) {
    for (const student of readSheet(workbook, sheetName)) {
      if (!studentsByRollNumber.has(student.rollNumber)) {
        studentsByRollNumber.set(student.rollNumber, student)
      }
    }
  }

  const students = [...studentsByRollNumber.values()]
  if (students.length === 0) {
    throw new Error('No valid enrolled student rows were found in the required worksheets')
  }
  if (process.env.DB_NAME !== 'smart_college_db') {
    throw new Error('Import aborted: DB_NAME must be exactly smart_college_db')
  }

  await sequelize.authenticate()
  const [databaseInfo] = await sequelize.query(
    'SELECT DATABASE() AS database_name, VERSION() AS mysql_version',
    { type: QueryTypes.SELECT },
  )
  if (databaseInfo.database_name !== 'smart_college_db' || !databaseInfo.mysql_version.startsWith('8.')) {
    throw new Error('Import aborted: the active connection is not Oracle MySQL 8.0 smart_college_db')
  }

  const transaction = await sequelize.transaction()
  try {
    const cseDepartment = await Department.findOne({
      where: { code: 'CSE' },
      transaction,
      lock: transaction.LOCK.UPDATE,
    })
    if (!cseDepartment) {
      throw new Error('CSE department was not found in smart_college_db')
    }

    for (const student of students) {
      const passwordHash = await bcrypt.hash(student.rollNumber, 12)
      const existingStudent = await User.findOne({
        where: { rollNumber: student.rollNumber },
        transaction,
        lock: transaction.LOCK.UPDATE,
      })

      if (existingStudent && existingStudent.role !== 'student') {
        throw new Error('An enrollment number is already assigned to a non-student account')
      }

      const emailOwner = await User.findOne({
        where: { email: student.email },
        transaction,
        lock: transaction.LOCK.UPDATE,
      })
      if (emailOwner && (!existingStudent || emailOwner.id !== existingStudent.id)) {
        throw new Error('An imported email address is already assigned to another account')
      }

      const values = {
        name: student.name,
        email: student.email,
        passwordHash,
        collegeName,
        role: 'student',
        rollNumber: student.rollNumber,
        departmentId: cseDepartment.id,
        isActive: true,
      }

      if (existingStudent) {
        await existingStudent.update(values, { transaction })
      } else {
        await User.create(values, { transaction })
      }
    }

    await transaction.commit()
  } catch (error) {
    await transaction.rollback()
    throw error
  }

  console.log(`Imported/updated students: ${students.length}`)
  console.log(`Source worksheets: ${sheetNames.join(', ')}`)
}

main()
  .catch((error) => {
    console.error(`Student import failed: ${error.message}`)
    process.exitCode = 1
  })
  .finally(async () => {
    await sequelize.close()
  })
