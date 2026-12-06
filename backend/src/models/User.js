const { DataTypes } = require('sequelize')

module.exports = (sequelize) =>
  sequelize.define(
    'User',
    {
      id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
      name: { type: DataTypes.STRING(150), allowNull: false },
      email: { type: DataTypes.STRING(255), allowNull: false, unique: true },
      collegeName: {
        type: DataTypes.STRING(150),
        allowNull: false,
        defaultValue: 'Lakshmi Narain College of Technology Excellence (LNCTE), Bhopal',
      },
      avatarUrl: { type: DataTypes.STRING(255), allowNull: true },
      phone: { type: DataTypes.STRING(30), allowNull: true },
      passwordHash: { type: DataTypes.STRING(255), allowNull: false },
      role: {
        type: DataTypes.ENUM('admin', 'faculty', 'mentor', 'student', 'parent'),
        allowNull: false,
      },
      rollNumber: { type: DataTypes.STRING(30), allowNull: true, unique: true },
      departmentId: { type: DataTypes.INTEGER, allowNull: true },
      section: { type: DataTypes.STRING(20), allowNull: true },
      parentOfStudentId: { type: DataTypes.INTEGER, allowNull: true },
      isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    },
    { tableName: 'users', underscored: true },
  )
