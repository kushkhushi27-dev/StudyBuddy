import User from '../models/User.js';
import PomodoroSession from '../models/PomodoroSession.js';
import Mark from '../models/Mark.js';
import Exam from '../models/Exam.js';
import Resource from '../models/Resource.js';
import {
  buildRecommendations,
  buildDatabaseRecommendations,
} from '../services/recommendation/recommendationEngine.js';
import { textMatchesSubjects } from '../utils/subjectMatcher.js';
import { getAllBranchSubjects } from '../utils/nitKkrSubjects.js';

const getRecommendations = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      res.status(404);
      throw new Error('User not found');
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const nextWeek = new Date(startOfToday);
    nextWeek.setDate(nextWeek.getDate() + 8);

    const [topCategories, weakSubjects, upcomingExams, dbResources] = await Promise.all([
      PomodoroSession.aggregate([
        { $match: { user: user._id, status: 'completed' } },
        { $group: { _id: '$category', total: { $sum: '$duration' } } },
        { $sort: { total: -1 } },
        { $limit: 5 },
      ]),
      Mark.aggregate([
        { $match: { user: user._id } },
        { $group: { _id: '$subject', avg: { $avg: '$percentage' } } },
        { $match: { avg: { $lt: 60 } } },
        { $sort: { avg: 1 } },
      ]),
      Exam.find({
        date: { $gte: startOfToday, $lt: nextWeek },
        isPostponed: false,
      }).limit(20),
      Resource.find({ isActive: true }).sort({ createdAt: -1 }).lean(),
    ]);

    let userSubjects = user.subjects || [];
    if (!userSubjects.length) {
      userSubjects = getAllBranchSubjects(user.branch);
    }

    const relevantExams = upcomingExams.filter((exam) => {
      const examSubject = exam.subject || exam.title || '';
      return textMatchesSubjects(examSubject, userSubjects);
    });

    let signals = {
      topCategories: topCategories.map((c) => c._id),
      weakSubjects: weakSubjects.map((s) => s._id),
      upcomingExams: relevantExams.map((e) => e.subject || e.title),
      subjects: userSubjects,
      userBranch: user.branch,
      userRole: user.role,
      focusSubject: req.query.subject ? req.query.subject.trim() : undefined,
    };

    // Always source Dashboard recommendations from MongoDB Resource documents.
    let recommendations = buildDatabaseRecommendations(dbResources, signals, 12);

    // On the Focus page (?subject=...), supplement DB matches with curated subject resources if needed.
    if (signals.focusSubject) {
      const curated = buildRecommendations(signals);
      const seenUrls = new Set(recommendations.map((r) => r.url));
      for (const item of curated) {
        if (!seenUrls.has(item.url)) {
          seenUrls.add(item.url);
          recommendations.push(item);
        }
        if (recommendations.length >= 8) break;
      }
    }

    res.json({ success: true, recommendations });
  } catch (error) {
    next(error);
  }
};

export { getRecommendations };
