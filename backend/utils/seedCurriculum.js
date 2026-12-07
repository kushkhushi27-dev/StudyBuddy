import Curriculum from '../models/Curriculum.js';
import User from '../models/User.js';
import NIT_KKR_CURRICULA from '../data/nitKkrCurricula.js';
import { getCurriculumForProfile } from './curriculumResolver.js';
import logger from './logger.js';

// Legacy hardcoded placeholder subject names that should be replaced with verified DB subjects
const LEGACY_PLACEHOLDER_SUBJECTS = new Set([
  'Mathematical Foundations',
  'Problem Solving & Programming in C',
  'Mathematics I',
  'Physics',
  'Programming in C',
  'Engineering Drawing',
  'English',
  'Data Mining',
  'Cloud Computing',
]);

const seedCurriculum = async ({ syncUsers = true } = {}) => {
  try {
    const ops = NIT_KKR_CURRICULA.map((doc) => ({
      updateOne: {
        filter: {
          programme: doc.programme,
          branch: doc.branch,
          admissionBatch: doc.admissionBatch,
          semester: doc.semester,
          subjectCode: doc.subjectCode,
          subjectName: doc.subjectName,
        },
        update: {
          $setOnInsert: {
            ...doc,
            sourceType: 'official_seed',
          },
        },
        upsert: true,
      },
    }));

    if (ops.length > 0) {
      await Curriculum.bulkWrite(ops, { ordered: false });
    }

    const totalCount = await Curriculum.countDocuments();
    logger.info(`NIT KKR Curriculum synced in MongoDB (${totalCount} course records)`);

    if (syncUsers) {
      const users = await User.find({ role: 'user' });
      for (const user of users) {
        const needsBackfill =
          !user.programme ||
          !user.admissionBatch ||
          (user.subjects || []).some((s) => LEGACY_PLACEHOLDER_SUBJECTS.has(s));

        if (!needsBackfill) continue;

        const resolved = await getCurriculumForProfile({
          programme: user.programme || '',
          branch: user.branch || '',
          admissionBatch: user.admissionBatch || '',
          semester: user.semester || 1,
        });

        user.programme = resolved.programme;
        user.branch = resolved.branch;
        user.admissionBatch = resolved.resolvedBatch || resolved.admissionBatch || '2024-25 onwards';

        if (resolved.courses.length > 0) {
          // Populate compulsory subjects + keep user's focus list clean and curriculum-accurate
          const compulsory = resolved.courses
            .filter((c) => c.isCompulsory)
            .map((c) => c.subjectName);
          user.subjects = compulsory.length > 0 ? [...new Set(compulsory)] : resolved.subjects;
        }
        await user.save();
        logger.info(`Migrated academic profile & subjects for user ${user.email} (${user.programme} / ${user.branch} Sem ${user.semester})`);
      }
    }

    return totalCount;
  } catch (error) {
    logger.error(`Failed to seed NIT KKR curriculum: ${error.message}`);
    throw error;
  }
};

export default seedCurriculum;
