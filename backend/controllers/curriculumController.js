import Curriculum from '../models/Curriculum.js';
import { UNAVAILABLE_PROGRAMMES } from '../data/nitKkrCurricula.js';
import { getCurriculumForProfile, resolveCanonicalProfile } from '../utils/curriculumResolver.js';

/**
 * GET /api/subjects/catalog or /api/curriculum/catalog
 * Returns all officially stored programmes, branches/specializations, admission batches,
 * and available semesters directly from MongoDB Curriculum.
 */
const getCurriculumCatalog = async (req, res, next) => {
  try {
    const rows = await Curriculum.aggregate([
      {
        $group: {
          _id: {
            programme: '$programme',
            branch: '$branch',
            branchCode: '$branchCode',
            department: '$department',
            admissionBatch: '$admissionBatch',
            status: '$status',
            sourceUrl: '$sourceUrl',
          },
          semesters: { $addToSet: '$semester' },
          subjectCount: { $sum: 1 },
        },
      },
      {
        $sort: {
          '_id.programme': 1,
          '_id.branch': 1,
          '_id.admissionBatch': -1,
        },
      },
    ]);

    const programmesSet = new Set();
    const branchesByProgramme = {};
    const batchesByBranch = {};
    const semestersByBranch = {};
    const branchMeta = {};

    for (const r of rows) {
      const { programme, branch, branchCode, department, admissionBatch, status, sourceUrl } = r._id;
      const sems = [...r.semesters].sort((a, b) => a - b);

      programmesSet.add(programme);
      if (!branchesByProgramme[programme]) branchesByProgramme[programme] = [];
      if (!branchesByProgramme[programme].includes(branch)) {
        branchesByProgramme[programme].push(branch);
      }

      const key = `${programme}::${branch}`;
      if (!batchesByBranch[key]) batchesByBranch[key] = [];
      if (!batchesByBranch[key].includes(admissionBatch)) {
        batchesByBranch[key].push(admissionBatch);
      }

      if (!semestersByBranch[key]) semestersByBranch[key] = new Set();
      sems.forEach((s) => semestersByBranch[key].add(s));

      if (!branchMeta[key]) {
        branchMeta[key] = {
          programme,
          branch,
          branchCode,
          department,
          batches: [],
        };
      }
      branchMeta[key].batches.push({
        admissionBatch,
        status,
        sourceUrl,
        semesters: sems,
        subjectCount: r.subjectCount,
      });
    }

    const serializedSemesters = {};
    for (const [k, set] of Object.entries(semestersByBranch)) {
      serializedSemesters[k] = [...set].sort((a, b) => a - b);
    }

    const preferredOrder = ['B.Tech', 'MCA', 'MBA', 'M.Tech', 'M.Sc.', 'B.Arch.'];
    const programmes = [...programmesSet].sort((a, b) => {
      const ia = preferredOrder.indexOf(a);
      const ib = preferredOrder.indexOf(b);
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return a.localeCompare(b);
    });

    res.json({
      success: true,
      programmes,
      branchesByProgramme,
      batchesByBranch,
      semestersByBranch: serializedSemesters,
      branchMeta: Object.values(branchMeta),
      unavailableProgrammes: UNAVAILABLE_PROGRAMMES,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/subjects or /api/curriculum
 * Fetches DB-driven subjects for a student's academic profile (or Register preview).
 * Supports scope=programme to fetch only subjects belonging to the student's programme & branch.
 */
const getSubjects = async (req, res, next) => {
  try {
    const queryProgramme = req.query.programme ?? req.user?.programme ?? '';
    const queryBranch = req.query.branch ?? req.user?.branch ?? '';
    const queryBatch = req.query.admissionBatch ?? req.user?.admissionBatch ?? '';
    const querySemester = req.query.semester ?? req.user?.semester ?? 1;
    const scope = String(req.query.scope || '').toLowerCase();
    const compulsoryOnly = req.query.compulsoryOnly === 'true';

    // Programme-scoped search for Focus page ("Find a subject" strictly restricted to student's curriculum)
    if (scope === 'programme') {
      const canonical = await resolveCanonicalProfile({
        programme: queryProgramme,
        branch: queryBranch,
        admissionBatch: queryBatch,
      });

      const currentSemData = await getCurriculumForProfile({
        programme: canonical.programme,
        branch: canonical.branch,
        admissionBatch: canonical.requestedBatch,
        semester: Number(querySemester) || 1,
      });

      // Also gather elective/core courses from the student's own branch across semesters
      // (filtered to their batch if matched, or all semesters of their own branch & programme only)
      const branchFilter = {
        programme: canonical.programme,
        branch: canonical.branch,
      };
      const allBranchCourses = await Curriculum.find(branchFilter)
        .sort({ semester: 1, isCompulsory: -1, subjectCode: 1 })
        .lean();

      // Prioritize current semester subjects first, then other semesters of the same branch/programme
      const seen = new Set();
      const orderedSubjects = [];
      const orderedCourses = [];

      for (const c of currentSemData.courses) {
        if (!seen.has(c.subjectName)) {
          seen.add(c.subjectName);
          orderedSubjects.push(c.subjectName);
          orderedCourses.push(c);
        }
      }
      for (const c of allBranchCourses) {
        if (!seen.has(c.subjectName)) {
          seen.add(c.subjectName);
          orderedSubjects.push(c.subjectName);
          orderedCourses.push(c);
        }
      }

      return res.json({
        success: true,
        programme: canonical.programme,
        branch: canonical.branch,
        resolvedBatch: currentSemData.resolvedBatch,
        semester: Number(querySemester) || 1,
        subjects: orderedSubjects,
        courses: orderedCourses,
      });
    }

    // Legacy `all=true` fallback: scope if branch/programme provided, otherwise list unique curriculum subjects
    if (req.query.all === 'true') {
      const filter = {};
      if (queryProgramme || queryBranch) {
        const canonical = await resolveCanonicalProfile({
          programme: queryProgramme,
          branch: queryBranch,
          admissionBatch: queryBatch,
        });
        filter.programme = canonical.programme;
        filter.branch = canonical.branch;
      }
      const names = await Curriculum.distinct('subjectName', filter);
      return res.json({ success: true, subjects: names.sort() });
    }

    const result = await getCurriculumForProfile({
      programme: queryProgramme,
      branch: queryBranch,
      admissionBatch: queryBatch,
      semester: querySemester,
      compulsoryOnly,
    });

    res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    next(error);
  }
};

export { getCurriculumCatalog, getSubjects };
