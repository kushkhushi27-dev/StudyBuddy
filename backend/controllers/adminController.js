import Curriculum from '../models/Curriculum.js';
import Exam from '../models/Exam.js';
import Notice from '../models/Notice.js';
import Notification from '../models/Notification.js';
import Resource from '../models/Resource.js';
import User from '../models/User.js';
import { UNAVAILABLE_PROGRAMMES } from '../data/nitKkrCurricula.js';
import logger from '../utils/logger.js';

const VALID_NOTICE_CATEGORIES = ['exam', 'academic', 'general', 'postponement', 'revision'];

const normalizeUrl = (rawUrl) => {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
};

const parseTags = (rawTags, category) => {
  const list = Array.isArray(rawTags)
    ? rawTags
    : typeof rawTags === 'string'
      ? rawTags.split(',')
      : [];
  const normalized = list.map((t) => String(t).trim().toLowerCase()).filter(Boolean);
  if (category) {
    const catLower = category.trim().toLowerCase();
    if (catLower && !normalized.includes(catLower)) {
      normalized.push(catLower);
    }
  }
  return [...new Set(normalized)];
};

const createExam = async (req, res, next) => {
  try {
    const title = req.body.title?.trim();
    if (!title) {
      res.status(400);
      throw new Error('Exam title is required');
    }

    let parsedDate = null;
    if (req.body.date) {
      parsedDate = new Date(req.body.date);
      if (isNaN(parsedDate.getTime())) {
        res.status(400);
        throw new Error('Invalid exam date');
      }
    }

    const exam = await Exam.create({
      ...req.body,
      title,
      subject: req.body.subject?.trim() || 'General',
      date: parsedDate,
      time: req.body.time?.trim() || undefined,
      venue: req.body.venue?.trim() || undefined,
      college: req.body.college?.trim() || 'NIT Kurukshetra',
      source: 'admin',
      createdBy: req.user._id,
      scrapedAt: new Date(),
      lastCheckedAt: new Date(),
    });
    res.status(201).json({ success: true, exam });
  } catch (error) {
    next(error);
  }
};

const getAdminExams = async (req, res, next) => {
  try {
    const exams = await Exam.find({
      $or: [{ source: 'admin' }, { sourceUrl: { $exists: false } }, { sourceUrl: null }, { sourceUrl: '' }],
    })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ success: true, exams });
  } catch (error) {
    next(error);
  }
};

const updateExam = async (req, res, next) => {
  try {
    const { examId } = req.params;
    const exam = await Exam.findByIdAndUpdate(
      examId,
      { ...req.body, lastCheckedAt: new Date() },
      { new: true }
    );
    if (!exam) {
      res.status(404);
      throw new Error('Exam not found');
    }
    res.json({ success: true, exam });
  } catch (error) {
    next(error);
  }
};

const deleteExam = async (req, res, next) => {
  try {
    const exam = await Exam.findByIdAndDelete(req.params.examId);
    if (!exam) {
      res.status(404);
      throw new Error('Exam not found');
    }
    res.json({ success: true, message: 'Exam deleted' });
  } catch (error) {
    next(error);
  }
};

const createNotice = async (req, res, next) => {
  try {
    const title = req.body.title?.trim();
    if (!title) {
      res.status(400);
      throw new Error('Notice title is required');
    }

    let category = String(req.body.category || 'general').trim().toLowerCase();
    if (category === 'revised') category = 'revision';
    if (!VALID_NOTICE_CATEGORIES.includes(category)) {
      res.status(400);
      throw new Error(`Invalid notice category: ${category}`);
    }

    const notice = await Notice.create({
      ...req.body,
      title,
      content: req.body.content?.trim() || '',
      category,
      college: req.body.college?.trim() || 'NIT Kurukshetra',
      source: 'admin',
      createdBy: req.user._id,
      publishedAt: req.body.publishedAt ? new Date(req.body.publishedAt) : new Date(),
      scrapedAt: new Date(),
      lastCheckedAt: new Date(),
    });
    res.status(201).json({ success: true, notice });
  } catch (error) {
    next(error);
  }
};

const getAdminNotices = async (req, res, next) => {
  try {
    const notices = await Notice.find({
      $or: [{ source: 'admin' }, { sourceUrl: { $exists: false } }, { sourceUrl: null }, { sourceUrl: '' }],
    })
      .sort({ createdAt: -1 })
      .limit(50);
    res.json({ success: true, notices });
  } catch (error) {
    next(error);
  }
};

const deleteNotice = async (req, res, next) => {
  try {
    const notice = await Notice.findByIdAndDelete(req.params.noticeId);
    if (!notice) {
      res.status(404);
      throw new Error('Notice not found');
    }
    res.json({ success: true, message: 'Notice deleted' });
  } catch (error) {
    next(error);
  }
};

const createResource = async (req, res, next) => {
  try {
    const title = req.body.title?.trim();
    const category = req.body.category?.trim();
    const url = normalizeUrl(req.body.url);

    if (!title || !category || !url) {
      res.status(400);
      throw new Error('Resource title, category, and URL are required');
    }

    const resource = await Resource.create({
      title,
      description: req.body.description?.trim() || '',
      type: req.body.type || 'article',
      url,
      category,
      tags: parseTags(req.body.tags, category),
      branch: req.body.branch?.trim() || '',
      semester: req.body.semester ? Number(req.body.semester) : null,
      reason: req.body.reason?.trim() || undefined,
      source: 'admin',
      uploadedBy: req.user._id,
      isActive: true,
    });

    logger.info(`Admin uploaded resource: ${resource.title} (${resource.category})`);
    res.status(201).json({ success: true, resource });
  } catch (error) {
    next(error);
  }
};

const getAdminResources = async (req, res, next) => {
  try {
    const resources = await Resource.find({ isActive: true })
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ success: true, resources });
  } catch (error) {
    next(error);
  }
};

const deleteResource = async (req, res, next) => {
  try {
    const resource = await Resource.findByIdAndDelete(req.params.resourceId);
    if (!resource) {
      res.status(404);
      throw new Error('Resource not found');
    }
    res.json({ success: true, message: 'Resource deleted' });
  } catch (error) {
    next(error);
  }
};

const broadcastAnnouncement = async (req, res, next) => {
  try {
    const { title, message, type = 'general' } = req.body;
    if (!title || !message) {
      res.status(400);
      throw new Error('Title and message are required');
    }

    const users = await User.find({ role: 'user' }).select('_id');
    const notifications = await Notification.insertMany(
      users.map((user) => ({
        user: user._id,
        title,
        message,
        type,
      }))
    );

    logger.info(`Admin broadcasted announcement to ${notifications.length} users`);
    res.json({ success: true, count: notifications.length });
  } catch (error) {
    next(error);
  }
};

const getUsers = async (req, res, next) => {
  try {
    const { search } = req.query;
    const query = { role: 'user' };

    if (search && search.trim()) {
      const term = search.trim();
      query.$or = [
        { name: { $regex: term, $options: 'i' } },
        { email: { $regex: term, $options: 'i' } },
        { college: { $regex: term, $options: 'i' } },
        { branch: { $regex: term, $options: 'i' } },
      ];
    }

    const users = await User.find(query)
      .select('-password')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: users.length,
      users,
    });
  } catch (error) {
    next(error);
  }
};

const getStats = async (req, res, next) => {
  try {
    const [userCount, examCount, noticeCount, resourceCount, curriculumCount, sessionCountDoc] = await Promise.all([
      User.countDocuments(),
      Exam.countDocuments(),
      Notice.countDocuments(),
      Resource.countDocuments({ isActive: true }),
      Curriculum.countDocuments(),
      // Import PomodoroSession dynamically to avoid circular issues
      import('../models/PomodoroSession.js').then((m) => m.default.countDocuments()),
    ]);

    res.json({
      success: true,
      stats: {
        users: userCount,
        exams: examCount,
        notices: noticeCount,
        resources: resourceCount,
        curriculumSubjects: curriculumCount,
        sessions: sessionCountDoc,
      },
    });
  } catch (error) {
    next(error);
  }
};

const getAdminCurriculum = async (req, res, next) => {
  try {
    const { programme, branch, admissionBatch, semester, status, search } = req.query;
    const filter = {};
    if (programme && programme !== 'all') filter.programme = programme;
    if (branch && branch !== 'all') filter.branch = branch;
    if (admissionBatch && admissionBatch !== 'all') filter.admissionBatch = admissionBatch;
    if (semester && semester !== 'all') filter.semester = Number(semester);
    if (status && status !== 'all') filter.status = status;
    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'i');
      filter.$or = [{ subjectName: regex }, { subjectCode: regex }, { electiveGroup: regex }];
    }

    const [items, programmes, branches, batches] = await Promise.all([
      Curriculum.find(filter)
        .sort({ programme: 1, branch: 1, admissionBatch: -1, semester: 1, isCompulsory: -1, subjectCode: 1 })
        .limit(300)
        .lean(),
      Curriculum.distinct('programme'),
      Curriculum.distinct('branch', programme && programme !== 'all' ? { programme } : {}),
      Curriculum.distinct(
        'admissionBatch',
        branch && branch !== 'all' ? { branch } : programme && programme !== 'all' ? { programme } : {}
      ),
    ]);

    res.json({
      success: true,
      subjects: items,
      filters: {
        programmes: programmes.sort(),
        branches: branches.sort(),
        batches: batches.sort(),
      },
      unavailableProgrammes: UNAVAILABLE_PROGRAMMES,
    });
  } catch (error) {
    next(error);
  }
};

const createCurriculumSubject = async (req, res, next) => {
  try {
    const {
      programme,
      department,
      branch,
      branchCode,
      admissionBatch,
      academicYear,
      semester,
      subjectCode,
      subjectName,
      subjectType,
      courseCategory,
      credits,
      isCompulsory,
      electiveGroup,
      status,
      sourceUrl,
    } = req.body;

    if (!programme?.trim() || !branch?.trim() || !admissionBatch?.trim() || !semester || !subjectCode?.trim() || !subjectName?.trim()) {
      res.status(400);
      throw new Error('Programme, branch, admission batch, semester, subject code, and subject name are required');
    }

    const existing = await Curriculum.findOne({
      programme: programme.trim(),
      branch: branch.trim(),
      admissionBatch: admissionBatch.trim(),
      semester: Number(semester),
      subjectCode: subjectCode.trim().toUpperCase(),
      subjectName: subjectName.trim(),
    });
    if (existing) {
      res.status(409);
      throw new Error('This subject already exists for the selected programme, batch, and semester');
    }

    const item = await Curriculum.create({
      programme: programme.trim(),
      department: department?.trim() || branch.trim(),
      branch: branch.trim(),
      branchCode: branchCode?.trim() || '',
      admissionBatch: admissionBatch.trim(),
      academicYear: academicYear?.trim() || admissionBatch.trim(),
      semester: Number(semester),
      subjectCode: subjectCode.trim().toUpperCase(),
      subjectName: subjectName.trim(),
      subjectType: subjectType || 'Theory',
      courseCategory: courseCategory?.trim() || (isCompulsory === false ? 'PE' : 'PC'),
      credits: Number(credits) || 0,
      isCompulsory: isCompulsory !== undefined ? Boolean(isCompulsory) : true,
      electiveGroup: electiveGroup?.trim() || '',
      status: status === 'proposed' ? 'proposed' : 'confirmed',
      sourceUrl: normalizeUrl(sourceUrl),
      lastVerifiedAt: new Date(),
      sourceType: 'admin',
      createdBy: req.user._id,
    });

    res.status(201).json({ success: true, subject: item });
  } catch (error) {
    next(error);
  }
};

const updateCurriculumSubject = async (req, res, next) => {
  try {
    const allowed = [
      'programme',
      'department',
      'branch',
      'branchCode',
      'admissionBatch',
      'academicYear',
      'semester',
      'subjectCode',
      'subjectName',
      'subjectType',
      'courseCategory',
      'credits',
      'isCompulsory',
      'electiveGroup',
      'status',
      'sourceUrl',
    ];
    const updates = {};
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }
    if (updates.subjectCode) updates.subjectCode = String(updates.subjectCode).trim().toUpperCase();
    if (updates.semester !== undefined) updates.semester = Number(updates.semester);
    if (updates.credits !== undefined) updates.credits = Number(updates.credits);
    if (updates.sourceUrl !== undefined) updates.sourceUrl = normalizeUrl(updates.sourceUrl);
    updates.lastVerifiedAt = new Date();

    const item = await Curriculum.findByIdAndUpdate(req.params.subjectId, updates, {
      new: true,
      runValidators: true,
    });

    if (!item) {
      res.status(404);
      throw new Error('Curriculum subject not found');
    }

    res.json({ success: true, subject: item });
  } catch (error) {
    next(error);
  }
};

const deleteCurriculumSubject = async (req, res, next) => {
  try {
    const item = await Curriculum.findByIdAndDelete(req.params.subjectId);
    if (!item) {
      res.status(404);
      throw new Error('Curriculum subject not found');
    }
    res.json({ success: true, message: 'Curriculum subject deleted' });
  } catch (error) {
    next(error);
  }
};

export {
  createExam,
  getAdminExams,
  updateExam,
  deleteExam,
  createNotice,
  getAdminNotices,
  deleteNotice,
  createResource,
  getAdminResources,
  deleteResource,
  getAdminCurriculum,
  createCurriculumSubject,
  updateCurriculumSubject,
  deleteCurriculumSubject,
  broadcastAnnouncement,
  getStats,
  getUsers,
};
