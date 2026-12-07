import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import { getCurriculumCatalog, getSubjects } from '../controllers/curriculumController.js';

const router = express.Router();

const attachOptionalUser = async (req, res, next) => {
  if (req.headers.authorization?.startsWith('Bearer')) {
    try {
      const token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
    } catch {
      // Ignore invalid optional token for public registration subject preview
    }
  }
  next();
};

router.get('/catalog', getCurriculumCatalog);
router.get('/', attachOptionalUser, getSubjects);

export default router;
