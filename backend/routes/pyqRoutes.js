import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import { getCatalog, serveFile } from '../controllers/pyqController.js';

const router = express.Router();

router.get('/', protect, getCatalog);
router.get('/files/:id', protect, serveFile);

export default router;
