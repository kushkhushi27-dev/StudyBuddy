import User from '../models/User.js';
import Curriculum from '../models/Curriculum.js';
import { getCurriculumForProfile } from '../utils/curriculumResolver.js';

const updateProfile = async (req, res, next) => {
  try {
    const updates = req.body;
    const allowed = [
      'name',
      'college',
      'programme',
      'branch',
      'admissionBatch',
      'semester',
      'dailyStudyGoal',
      'interests',
      'preferredCategories',
      'focusSound',
      'theme',
      'activeTeddy',
      'subjects',
    ];
    const filtered = {};
    Object.keys(updates).forEach((key) => {
      if (allowed.includes(key)) filtered[key] = updates[key];
    });

    const currentUser = await User.findById(req.user._id);
    const nextProgramme = filtered.programme !== undefined ? filtered.programme : currentUser.programme || '';
    const nextBranch = filtered.branch !== undefined ? filtered.branch : currentUser.branch || '';
    const nextBatch = filtered.admissionBatch !== undefined ? filtered.admissionBatch : currentUser.admissionBatch || '';
    const nextSemester = filtered.semester !== undefined ? Number(filtered.semester) : currentUser.semester;

    const academicChanged =
      filtered.programme !== undefined ||
      filtered.branch !== undefined ||
      filtered.admissionBatch !== undefined ||
      filtered.semester !== undefined;

    if (academicChanged) {
      const resolved = await getCurriculumForProfile({
        programme: nextProgramme,
        branch: nextBranch,
        admissionBatch: nextBatch,
        semester: nextSemester,
      });
      filtered.programme = resolved.programme;
      filtered.branch = resolved.branch;
      filtered.admissionBatch = resolved.resolvedBatch || resolved.admissionBatch || nextBatch;

      if (filtered.subjects === undefined) {
        const compulsory = resolved.courses
          .filter((c) => c.isCompulsory)
          .map((c) => c.subjectName);
        filtered.subjects =
          compulsory.length > 0 ? [...new Set(compulsory)] : resolved.subjects;
      }
    }

    // Ensure manually submitted subjects strictly belong to the student's official curriculum (when curriculum exists)
    if (Array.isArray(filtered.subjects)) {
      const allowedNames = await Curriculum.distinct('subjectName', {
        programme: filtered.programme !== undefined ? filtered.programme : currentUser.programme,
        branch: filtered.branch !== undefined ? filtered.branch : currentUser.branch,
      });
      if (allowedNames.length > 0) {
        const allowedSet = new Set(allowedNames.map((n) => n.toLowerCase()));
        filtered.subjects = [
          ...new Set(
            filtered.subjects
              .map((s) => String(s || '').trim())
              .filter((s) => allowedSet.has(s.toLowerCase()))
          ),
        ];
      }
    }

    const user = await User.findByIdAndUpdate(req.user._id, filtered, { new: true });
    res.json({ success: true, user });
  } catch (error) {
    next(error);
  }
};

export { updateProfile };
