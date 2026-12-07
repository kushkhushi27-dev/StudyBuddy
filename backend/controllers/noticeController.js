import Notice from '../models/Notice.js';

const ADMIN_NOTICE_OR = [
  { source: 'admin' },
  { sourceUrl: { $exists: false } },
  { sourceUrl: null },
  { sourceUrl: '' },
];

const getNotices = async (req, res, next) => {
  try {
    const { category } = req.query;
    const baseFilter = category ? { category } : {};

    const [adminNotices, recentNotices] = await Promise.all([
      Notice.find({ ...baseFilter, $or: ADMIN_NOTICE_OR })
        .sort({ publishedAt: -1, createdAt: -1 })
        .limit(30),
      Notice.find(baseFilter)
        .sort({ createdAt: -1 })
        .limit(30),
    ]);

    const seenIds = new Set();
    const notices = [];
    for (const notice of [...adminNotices, ...recentNotices]) {
      const id = String(notice._id);
      if (!seenIds.has(id)) {
        seenIds.add(id);
        notices.push(notice);
      }
    }

    notices.sort((a, b) => {
      const aIsAdmin = a.source === 'admin' || !a.sourceUrl ? 1 : 0;
      const bIsAdmin = b.source === 'admin' || !b.sourceUrl ? 1 : 0;
      if (aIsAdmin !== bIsAdmin) return bIsAdmin - aIsAdmin;
      return new Date(b.publishedAt || b.createdAt || 0) - new Date(a.publishedAt || a.createdAt || 0);
    });

    res.json({ success: true, notices: notices.slice(0, 30) });
  } catch (error) {
    next(error);
  }
};

export { getNotices };
