import User from '../models/User.js';
import logger from './logger.js';

const seedAdmin = async () => {
  try {
    const email = process.env.ADMIN_EMAIL || 'admin@studybuddy.app';
    const password = process.env.ADMIN_PASSWORD || 'StudyAdmin@123';
    const name = process.env.ADMIN_NAME || 'Admin';

    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.role !== 'admin') {
        existing.role = 'admin';
        await existing.save();
        logger.info(`Promoted existing ${email} to admin`);
      }
      return;
    }

    await User.create({
      name,
      email,
      password,
      role: 'admin',
      college: 'StudyBuddy',
      branch: 'Admin',
      semester: 1,
    });

    logger.info(`Predefined admin user created: ${email}`);
  } catch (error) {
    logger.error(`Failed to seed admin user: ${error.message}`);
  }
};

export default seedAdmin;
