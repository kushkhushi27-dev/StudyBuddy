import Exam from '../models/Exam.js';
import Notice from '../models/Notice.js';
import User from '../models/User.js';
import { textMatchesSubjects } from '../utils/subjectMatcher.js';

const ADMIN_EXAM_OR = [
  { source: 'admin' },
  { sourceUrl: { $exists: false } },
  { sourceUrl: null },
  { sourceUrl: '' },
];

const getExams = async (req, res, next) => {
  try {
    const { upcoming } = req.query;
    const user = await User.findById(req.user._id);
    const userSubjects = user?.subjects || [];

    const andClauses = [];
    if (upcoming === 'true') {
      const startOfToday = new Date();
      startOfToday.setHours(0, 0, 0, 0);
      andClauses.push({
        $or: [
          { date: { $gte: startOfToday } },
          { date: null },
          { date: { $exists: false } },
        ],
      });
    }

    const adminFilter = { $and: [...andClauses, { $or: ADMIN_EXAM_OR }] };
    const scrapedFilter = {
      $and: [
        ...andClauses,
        { source: { $ne: 'admin' } },
        { sourceUrl: { $exists: true, $nin: [null, ''] } },
      ],
    };

    const [adminExams, scrapedExams] = await Promise.all([
      Exam.find(adminFilter).sort({ createdAt: -1 }).limit(50),
      Exam.find(scrapedFilter).sort({ date: 1, lastCheckedAt: -1 }).limit(50),
    ]);

    // Filter scraped exams by user's course/subjects when available; always keep admin-uploaded exams.
    const relevantScraped =
      userSubjects.length > 0
        ? scrapedExams.filter((exam) =>
            textMatchesSubjects(exam.subject || exam.title || '', userSubjects)
          )
        : scrapedExams;

    const seenIds = new Set();
    const combined = [];
    for (const exam of [...adminExams, ...relevantScraped]) {
      const id = String(exam._id);
      if (!seenIds.has(id)) {
        seenIds.add(id);
        combined.push(exam);
      }
    }

    // Sort dated upcoming exams chronologically first, then TBA exams with newest admin uploads first.
    combined.sort((a, b) => {
      const aHasDate = Boolean(a.date);
      const bHasDate = Boolean(b.date);
      if (aHasDate && bHasDate) {
        const diff = new Date(a.date).getTime() - new Date(b.date).getTime();
        if (diff !== 0) return diff;
      } else if (aHasDate !== bHasDate) {
        return aHasDate ? -1 : 1;
      }
      const aIsAdmin = a.source === 'admin' || !a.sourceUrl ? 1 : 0;
      const bIsAdmin = b.source === 'admin' || !b.sourceUrl ? 1 : 0;
      if (aIsAdmin !== bIsAdmin) return bIsAdmin - aIsAdmin;
      return new Date(b.createdAt || b.lastCheckedAt || 0) - new Date(a.createdAt || a.lastCheckedAt || 0);
    });

    res.json({ success: true, exams: combined.slice(0, 30) });
  } catch (error) {
    next(error);
  }
};

const getExamStatus = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [latestExam, latestNotice, upcomingExamCount, noticeCount] = await Promise.all([
      Exam.findOne().sort({ lastCheckedAt: -1, updatedAt: -1 }),
      Notice.findOne().sort({ lastCheckedAt: -1, updatedAt: -1, createdAt: -1 }),
      Exam.countDocuments({
        $or: [
          { date: { $gte: startOfToday } },
          { date: null },
          { date: { $exists: false } },
        ],
      }),
      Notice.countDocuments(),
    ]);

    const examTime = latestExam
      ? new Date(latestExam.lastCheckedAt || latestExam.updatedAt || latestExam.createdAt).getTime()
      : 0;
    const noticeTime = latestNotice
      ? new Date(latestNotice.lastCheckedAt || latestNotice.updatedAt || latestNotice.createdAt).getTime()
      : 0;
    const maxTime = Math.max(examTime, noticeTime);
    const lastCheckedAt = maxTime > 0 ? new Date(maxTime) : null;
    const hasUpdate = Boolean(latestExam || latestNotice);

    let message = 'No academic updates or exam schedules have been uploaded yet.';
    if (hasUpdate) {
      const parts = [];
      if (upcomingExamCount > 0) {
        parts.push(`${upcomingExamCount} upcoming exam${upcomingExamCount === 1 ? '' : 's'}`);
      }
      if (noticeCount > 0) {
        parts.push(`${noticeCount} academic notice${noticeCount === 1 ? '' : 's'}`);
      }
      message =
        parts.length > 0
          ? `Active updates available: ${parts.join(' and ')}.`
          : 'Schedule database is connected and up to date.';
    }

    res.json({
      success: true,
      hasUpdate,
      lastCheckedAt,
      upcomingExamCount,
      noticeCount,
      message,
    });
  } catch (error) {
    next(error);
  }
};

export { getExams, getExamStatus };
