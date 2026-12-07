import Curriculum from '../models/Curriculum.js';
import { resolveBranchProfile } from '../data/nitKkrCurricula.js';

const parseStartYear = (batchStr = '') => {
  const m = String(batchStr || '').match(/(20\d{2}|19\d{2})/);
  return m ? Number(m[1]) : null;
};

/**
 * Given a student's raw programme/branch/batch/semester, resolve canonical programme & branch
 * by checking exact Curriculum matches first, then falling back to alias rules.
 */
const resolveCanonicalProfile = async ({ programme = '', branch = '', admissionBatch = '' } = {}) => {
  const rawBranch = String(branch || '').trim();
  const rawProg = String(programme || '').trim();

  if (rawProg && rawBranch) {
    const exactExists = await Curriculum.exists({ programme: rawProg, branch: rawBranch });
    if (exactExists) {
      return {
        programme: rawProg,
        branch: rawBranch,
        requestedBatch: String(admissionBatch || '').trim(),
      };
    }
  } else if (rawBranch) {
    const branchMatch = await Curriculum.findOne({ branch: rawBranch }).select('programme branch admissionBatch').lean();
    if (branchMatch) {
      return {
        programme: branchMatch.programme,
        branch: branchMatch.branch,
        requestedBatch: String(admissionBatch || '').trim(),
      };
    }
  }

  const normalized = resolveBranchProfile(rawBranch, rawProg);
  return {
    programme: normalized.programme,
    branch: normalized.branch,
    requestedBatch: String(admissionBatch || '').trim() || normalized.defaultBatch,
  };
};

/**
 * Picks the single best matching admissionBatch for (programme, branch, semester)
 * without ever mixing different syllabus versions together.
 */
const resolveApplicableBatch = async ({ programme, branch, admissionBatch = '', semester }) => {
  const semNum = Number(semester) || 1;
  const batches = await Curriculum.distinct('admissionBatch', {
    programme,
    branch,
    semester: semNum,
  });

  if (batches.length === 0) return null;

  const requested = String(admissionBatch || '').trim();
  if (requested && batches.includes(requested)) {
    return requested;
  }

  // Case-insensitive match
  if (requested) {
    const ci = batches.find((b) => b.toLowerCase() === requested.toLowerCase());
    if (ci) return ci;
  }

  const targetYear = parseStartYear(requested);
  const scored = batches.map((b) => ({
    batch: b,
    year: parseStartYear(b) || 0,
  }));

  if (targetYear) {
    // Prefer the latest w.e.f. batch whose starting year <= targetYear
    const eligible = scored
      .filter((item) => item.year > 0 && item.year <= targetYear)
      .sort((a, b) => b.year - a.year);
    if (eligible.length > 0) {
      return eligible[0].batch;
    }
  }

  // Otherwise pick the latest published batch
  scored.sort((a, b) => b.year - a.year);
  return scored[0].batch;
};

/**
 * Fetches applicable subjects for a student's academic profile from MongoDB Curriculum.
 */
const getCurriculumForProfile = async ({
  programme = '',
  branch = '',
  admissionBatch = '',
  semester = 1,
  compulsoryOnly = false,
} = {}) => {
  const semNum = Math.max(1, Math.min(12, Number(semester) || 1));
  const canonical = await resolveCanonicalProfile({ programme, branch, admissionBatch });
  const resolvedBatch = await resolveApplicableBatch({
    programme: canonical.programme,
    branch: canonical.branch,
    admissionBatch: canonical.requestedBatch,
    semester: semNum,
  });

  if (!resolvedBatch) {
    return {
      programme: canonical.programme,
      branch: canonical.branch,
      admissionBatch: canonical.requestedBatch,
      resolvedBatch: null,
      semester: semNum,
      academicYear: '',
      status: 'unavailable',
      sourceUrl: '',
      department: '',
      lastVerifiedAt: null,
      courses: [],
      subjects: [],
    };
  }

  const query = {
    programme: canonical.programme,
    branch: canonical.branch,
    admissionBatch: resolvedBatch,
    semester: semNum,
  };
  if (compulsoryOnly) {
    query.isCompulsory = true;
  }

  const courses = await Curriculum.find(query)
    .sort({ isCompulsory: -1, subjectCode: 1, subjectName: 1 })
    .lean();

  const first = courses[0] || {};
  const hasConfirmed = courses.some((c) => c.status === 'confirmed');

  // Ordered unique subject names (compulsory first, electives after)
  const seenNames = new Set();
  const subjects = [];
  for (const c of courses) {
    if (!seenNames.has(c.subjectName)) {
      seenNames.add(c.subjectName);
      subjects.push(c.subjectName);
    }
  }

  return {
    programme: canonical.programme,
    branch: canonical.branch,
    admissionBatch: canonical.requestedBatch,
    resolvedBatch,
    semester: semNum,
    department: first.department || '',
    academicYear: first.academicYear || '',
    status: hasConfirmed ? (courses.every((c) => c.status === 'confirmed') ? 'confirmed' : 'mixed') : first.status || 'confirmed',
    sourceUrl: first.sourceUrl || '',
    lastVerifiedAt: first.lastVerifiedAt || null,
    courses,
    subjects,
  };
};

export {
  resolveCanonicalProfile,
  resolveApplicableBatch,
  getCurriculumForProfile,
  parseStartYear,
};
