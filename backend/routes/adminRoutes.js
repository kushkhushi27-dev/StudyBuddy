import express from 'express';
import { protect, adminOnly } from '../middleware/authMiddleware.js';
import {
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
} from '../controllers/adminController.js';

const router = express.Router();

router.use(protect, adminOnly);

router.get('/stats', getStats);
router.get('/users', getUsers);
router.get('/curriculum', getAdminCurriculum);
router.post('/curriculum', createCurriculumSubject);
router.put('/curriculum/:subjectId', updateCurriculumSubject);
router.delete('/curriculum/:subjectId', deleteCurriculumSubject);
router.get('/exams', getAdminExams);
router.post('/exams', createExam);
router.put('/exams/:examId', updateExam);
router.delete('/exams/:examId', deleteExam);
router.get('/notices', getAdminNotices);
router.post('/notices', createNotice);
router.delete('/notices/:noticeId', deleteNotice);
router.get('/resources', getAdminResources);
router.post('/resources', createResource);
router.delete('/resources/:resourceId', deleteResource);
router.post('/announcements', broadcastAnnouncement);

export default router;
