import mongoose from 'mongoose';

const curriculumSchema = new mongoose.Schema(
  {
    programme: {
      type: String,
      required: [true, 'Programme is required'],
      trim: true,
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
    },
    branch: {
      type: String,
      required: [true, 'Branch / specialization is required'],
      trim: true,
    },
    branchCode: {
      type: String,
      trim: true,
      default: '',
    },
    admissionBatch: {
      type: String,
      required: [true, 'Admission batch is required'],
      trim: true,
    },
    academicYear: {
      type: String,
      required: [true, 'Academic year is required'],
      trim: true,
    },
    semester: {
      type: Number,
      required: [true, 'Semester is required'],
      min: 1,
      max: 12,
    },
    subjectCode: {
      type: String,
      required: [true, 'Subject code is required'],
      trim: true,
      uppercase: true,
    },
    subjectName: {
      type: String,
      required: [true, 'Subject name is required'],
      trim: true,
    },
    subjectType: {
      type: String,
      enum: [
        'Theory',
        'Lab',
        'Elective',
        'Open Elective',
        'Project',
        'Seminar',
        'Audit',
        'Non-Credit',
        'Integrated',
      ],
      default: 'Theory',
    },
    courseCategory: {
      type: String,
      trim: true,
      default: 'PC',
    },
    credits: {
      type: Number,
      default: 0,
      min: 0,
    },
    isCompulsory: {
      type: Boolean,
      default: true,
    },
    electiveGroup: {
      type: String,
      trim: true,
      default: '',
    },
    status: {
      type: String,
      enum: ['confirmed', 'proposed'],
      default: 'confirmed',
    },
    sourceUrl: {
      type: String,
      trim: true,
      default: '',
    },
    lastVerifiedAt: {
      type: Date,
      default: Date.now,
    },
    sourceType: {
      type: String,
      enum: ['official_seed', 'admin'],
      default: 'official_seed',
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

curriculumSchema.index(
  {
    programme: 1,
    branch: 1,
    admissionBatch: 1,
    semester: 1,
    subjectCode: 1,
    subjectName: 1,
  },
  { unique: true }
);

curriculumSchema.index({ programme: 1, branch: 1, admissionBatch: 1, semester: 1 });
curriculumSchema.index({ subjectName: 'text', subjectCode: 'text' });

const Curriculum = mongoose.model('Curriculum', curriculumSchema);
export default Curriculum;
