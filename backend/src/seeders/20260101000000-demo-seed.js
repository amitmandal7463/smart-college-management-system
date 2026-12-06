'use strict'

const bcrypt = require('bcryptjs')

module.exports = {
  async up(queryInterface) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('The demo seeder is disabled in production.')
    }

    const demoPassword = process.env.DEMO_PASSWORD
    if (typeof demoPassword !== 'string' || demoPassword.length < 8) {
      throw new Error('Set DEMO_PASSWORD to at least 8 characters before running the demo seeder.')
    }

    const now = new Date()
    const passwordHash = await bcrypt.hash(demoPassword, 12)

    await queryInterface.bulkInsert('departments', [
      { id: 1, name: 'Computer Science and Engineering', code: 'CSE', created_at: now, updated_at: now },
      { id: 2, name: 'Electronics and Communication Engineering', code: 'ECE', created_at: now, updated_at: now },
    ], { ignoreDuplicates: true })

    await queryInterface.bulkInsert('users', [
      { id: 1, name: 'System Administrator', email: 'admin@smartcollege.test', phone: '9000000001', password_hash: passwordHash, role: 'admin', department_id: null, section: null, parent_of_student_id: null, is_active: true, created_at: now, updated_at: now },
      { id: 2, name: 'Aarav Sharma', email: 'faculty.cse@smartcollege.test', phone: '9000000002', password_hash: passwordHash, role: 'faculty', department_id: 1, section: null, parent_of_student_id: null, is_active: true, created_at: now, updated_at: now },
      { id: 3, name: 'Diya Patel', email: 'faculty.ece@smartcollege.test', phone: '9000000003', password_hash: passwordHash, role: 'faculty', department_id: 2, section: null, parent_of_student_id: null, is_active: true, created_at: now, updated_at: now },
      { id: 4, name: 'Rohan Verma', email: 'mentor.cse@smartcollege.test', phone: '9000000004', password_hash: passwordHash, role: 'mentor', department_id: 1, section: 'A', parent_of_student_id: null, is_active: true, created_at: now, updated_at: now },
      { id: 5, name: 'Ananya Singh', email: 'student1@smartcollege.test', phone: '9000000005', password_hash: passwordHash, role: 'student', roll_number: '0176CS241001', department_id: 1, section: 'A', parent_of_student_id: null, is_active: true, created_at: now, updated_at: now },
      { id: 6, name: 'Vihaan Gupta', email: 'student2@smartcollege.test', phone: '9000000006', password_hash: passwordHash, role: 'student', roll_number: '0176CS241002', department_id: 1, section: 'A', parent_of_student_id: null, is_active: true, created_at: now, updated_at: now },
      { id: 7, name: 'Sara Khan', email: 'student3@smartcollege.test', phone: '9000000007', password_hash: passwordHash, role: 'student', roll_number: '0176CS241003', department_id: 1, section: 'A', parent_of_student_id: null, is_active: true, created_at: now, updated_at: now },
      { id: 8, name: 'Meera Singh', email: 'parent1@smartcollege.test', phone: '9000000008', password_hash: passwordHash, role: 'parent', roll_number: null, department_id: null, section: null, parent_of_student_id: 5, is_active: true, created_at: now, updated_at: now },
      { id: 9, name: 'Karan Gupta', email: 'parent2@smartcollege.test', phone: '9000000009', password_hash: passwordHash, role: 'parent', roll_number: null, department_id: null, section: null, parent_of_student_id: 6, is_active: true, created_at: now, updated_at: now },
    ], { ignoreDuplicates: true })

    // Keep the student quick-fill password aligned when the seeded row already exists.
    await queryInterface.bulkUpdate(
      'users',
      { password_hash: passwordHash, updated_at: now },
      {
        email: 'student1@smartcollege.test',
        role: 'student',
        roll_number: '0176CS241001',
      },
    )

    await queryInterface.bulkInsert('subjects', [
      { id: 1, name: 'Database Management Systems', code: 'CSE301', department_id: 1, faculty_id: 2, created_at: now, updated_at: now },
      { id: 2, name: 'Digital Electronics', code: 'ECE201', department_id: 2, faculty_id: 3, created_at: now, updated_at: now },
    ], { ignoreDuplicates: true })

    await queryInterface.bulkInsert('notices', [
      { id: 1, title: 'Welcome to the new semester', description: 'Please review your semester timetable and attend the orientation session.', category: 'Academic', priority: 'Important', department_id: null, attachment_url: null, publish_date: now, expiry_date: null, is_archived: false, created_by: 1, created_at: now, updated_at: now },
      { id: 2, title: 'CSE lab schedule', description: 'The computer science laboratory schedule is available from the department office.', category: 'Department', priority: 'Normal', department_id: 1, attachment_url: null, publish_date: now, expiry_date: null, is_archived: false, created_by: 2, created_at: now, updated_at: now },
    ], { ignoreDuplicates: true })

    await queryInterface.bulkInsert('holidays', [
      { id: 1, title: 'Republic Day', holiday_date: '2027-01-26', description: 'College will remain closed for Republic Day.', department_id: null, reminder_sent: false, created_by: 1, created_at: now, updated_at: now },
    ], { ignoreDuplicates: true })

    await queryInterface.bulkInsert('attendance_records', [
      { id: 1, student_id: 5, subject_id: 1, attendance_date: '2026-12-01', status: 'Present', marked_by: 2, created_at: now, updated_at: now },
      { id: 2, student_id: 6, subject_id: 1, attendance_date: '2026-12-01', status: 'Absent', marked_by: 2, created_at: now, updated_at: now },
      { id: 3, student_id: 7, subject_id: 1, attendance_date: '2026-12-01', status: 'Present', marked_by: 2, created_at: now, updated_at: now },
    ], { ignoreDuplicates: true })
  },

  async down(queryInterface) {
    await queryInterface.bulkDelete('attendance_records', null, {})
    await queryInterface.bulkDelete('holidays', null, {})
    await queryInterface.bulkDelete('notices', null, {})
    await queryInterface.bulkDelete('subjects', null, {})
    await queryInterface.bulkDelete('users', null, {})
    await queryInterface.bulkDelete('departments', null, {})
  },
}
