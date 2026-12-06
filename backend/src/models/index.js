const sequelize = require('../config/db')

const Department = require('./Department')(sequelize)
const User = require('./User')(sequelize)
const Subject = require('./Subject')(sequelize)
const Notice = require('./Notice')(sequelize)
const CompulsoryWork = require('./CompulsoryWork')(sequelize)
const CompulsoryAcknowledgment = require('./CompulsoryAcknowledgment')(sequelize)
const MidtermMark = require('./MidtermMark')(sequelize)
const MidtermExamSheet = require('./MidtermExamSheet')(sequelize)
const Holiday = require('./Holiday')(sequelize)
const AttendanceRecord = require('./AttendanceRecord')(sequelize)
const AbsentAppeal = require('./AbsentAppeal')(sequelize)
const ExamSeating = require('./ExamSeating')(sequelize)
const Notification = require('./Notification')(sequelize)
const AlertDispatchLog = require('./AlertDispatchLog')(sequelize)

Department.hasMany(User, { as: 'users', foreignKey: 'departmentId' })
User.belongsTo(Department, { as: 'department', foreignKey: 'departmentId' })
User.belongsTo(User, { as: 'child', foreignKey: 'parentOfStudentId' })
User.hasMany(User, { as: 'parents', foreignKey: 'parentOfStudentId' })

Department.hasMany(Subject, { as: 'subjects', foreignKey: 'departmentId' })
Subject.belongsTo(Department, { as: 'department', foreignKey: 'departmentId' })
User.hasMany(Subject, { as: 'teachingSubjects', foreignKey: 'facultyId' })
Subject.belongsTo(User, { as: 'faculty', foreignKey: 'facultyId' })

Department.hasMany(Notice, { as: 'notices', foreignKey: 'departmentId' })
Notice.belongsTo(Department, { as: 'department', foreignKey: 'departmentId' })
User.hasMany(Notice, { as: 'createdNotices', foreignKey: 'createdBy' })
Notice.belongsTo(User, { as: 'creator', foreignKey: 'createdBy' })

Department.hasMany(CompulsoryWork, { as: 'compulsoryWorks', foreignKey: 'departmentId' })
CompulsoryWork.belongsTo(Department, { as: 'department', foreignKey: 'departmentId' })
User.hasMany(CompulsoryWork, { as: 'createdWorks', foreignKey: 'createdBy' })
CompulsoryWork.belongsTo(User, { as: 'creator', foreignKey: 'createdBy' })
CompulsoryWork.hasMany(CompulsoryAcknowledgment, { as: 'acknowledgments', foreignKey: 'workId' })
CompulsoryAcknowledgment.belongsTo(CompulsoryWork, { as: 'work', foreignKey: 'workId' })
User.hasMany(CompulsoryAcknowledgment, { as: 'workAcknowledgments', foreignKey: 'studentId' })
CompulsoryAcknowledgment.belongsTo(User, { as: 'student', foreignKey: 'studentId' })

User.hasMany(MidtermMark, { as: 'midtermMarks', foreignKey: 'studentId' })
MidtermMark.belongsTo(User, { as: 'student', foreignKey: 'studentId' })
Subject.hasMany(MidtermMark, { as: 'midtermMarks', foreignKey: 'subjectId' })
MidtermMark.belongsTo(Subject, { as: 'subject', foreignKey: 'subjectId' })
User.hasMany(MidtermMark, { as: 'updatedMarks', foreignKey: 'updatedBy' })
MidtermMark.belongsTo(User, { as: 'updater', foreignKey: 'updatedBy' })

User.hasMany(MidtermExamSheet, { as: 'midtermExamSheets', foreignKey: 'studentId' })
MidtermExamSheet.belongsTo(User, { as: 'student', foreignKey: 'studentId' })
Subject.hasMany(MidtermExamSheet, { as: 'midtermExamSheets', foreignKey: 'subjectId' })
MidtermExamSheet.belongsTo(Subject, { as: 'subject', foreignKey: 'subjectId' })
User.hasMany(MidtermExamSheet, { as: 'uploadedExamSheets', foreignKey: 'uploadedBy' })
MidtermExamSheet.belongsTo(User, { as: 'uploader', foreignKey: 'uploadedBy' })

Department.hasMany(Holiday, { as: 'holidays', foreignKey: 'departmentId' })
Holiday.belongsTo(Department, { as: 'department', foreignKey: 'departmentId' })
User.hasMany(Holiday, { as: 'createdHolidays', foreignKey: 'createdBy' })
Holiday.belongsTo(User, { as: 'creator', foreignKey: 'createdBy' })

User.hasMany(AttendanceRecord, { as: 'attendanceRecords', foreignKey: 'studentId' })
AttendanceRecord.belongsTo(User, { as: 'student', foreignKey: 'studentId' })
Subject.hasMany(AttendanceRecord, { as: 'attendanceRecords', foreignKey: 'subjectId' })
AttendanceRecord.belongsTo(Subject, { as: 'subject', foreignKey: 'subjectId' })
User.hasMany(AttendanceRecord, { as: 'markedAttendance', foreignKey: 'markedBy' })
AttendanceRecord.belongsTo(User, { as: 'marker', foreignKey: 'markedBy' })

User.hasMany(AbsentAppeal, { as: 'absentAppeals', foreignKey: 'studentId' })
AbsentAppeal.belongsTo(User, { as: 'student', foreignKey: 'studentId' })
Subject.hasMany(AbsentAppeal, { as: 'absentAppeals', foreignKey: 'subjectId' })
AbsentAppeal.belongsTo(Subject, { as: 'subject', foreignKey: 'subjectId' })
User.hasMany(AbsentAppeal, { as: 'appealsToReview', foreignKey: 'teacherId' })
AbsentAppeal.belongsTo(User, { as: 'teacher', foreignKey: 'teacherId' })
User.hasMany(AbsentAppeal, { as: 'reviewedAppeals', foreignKey: 'reviewedBy' })
AbsentAppeal.belongsTo(User, { as: 'reviewer', foreignKey: 'reviewedBy' })

User.hasMany(ExamSeating, { as: 'createdExamSeatings', foreignKey: 'createdBy' })
ExamSeating.belongsTo(User, { as: 'creator', foreignKey: 'createdBy' })
User.hasMany(ExamSeating, {
  as: 'studentExamSeatings',
  foreignKey: 'singleRollNo',
  sourceKey: 'rollNumber',
  constraints: false,
})
ExamSeating.belongsTo(User, {
  as: 'student',
  foreignKey: 'singleRollNo',
  targetKey: 'rollNumber',
  constraints: false,
})
Subject.hasMany(ExamSeating, { as: 'examSeatings', foreignKey: 'subjectId' })
ExamSeating.belongsTo(Subject, { as: 'subject', foreignKey: 'subjectId' })
User.hasMany(Notification, { as: 'notifications', foreignKey: 'userId' })
Notification.belongsTo(User, { as: 'user', foreignKey: 'userId' })
User.hasMany(AlertDispatchLog, { as: 'alertDispatchLogs', foreignKey: 'recipientUserId' })
AlertDispatchLog.belongsTo(User, { as: 'recipient', foreignKey: 'recipientUserId' })

module.exports = {
  sequelize,
  Department,
  User,
  Subject,
  Notice,
  CompulsoryWork,
  CompulsoryAcknowledgment,
  MidtermMark,
  MidtermExamSheet,
  Holiday,
  AttendanceRecord,
  AbsentAppeal,
  ExamSeating,
  Notification,
  AlertDispatchLog,
}
