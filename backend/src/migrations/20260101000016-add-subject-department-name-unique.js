'use strict'

module.exports = {
  async up(queryInterface) {
    await queryInterface.addConstraint('subjects', {
      fields: ['department_id', 'name'],
      type: 'unique',
      name: 'uq_subjects_department_name',
    })
  },
  async down(queryInterface) {
    await queryInterface.removeConstraint('subjects', 'uq_subjects_department_name')
  },
}
