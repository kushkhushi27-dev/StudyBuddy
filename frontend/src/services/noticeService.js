import api from './api.js';

const noticeService = {
  getNotices: (category) =>
    api.get('/notices', { params: category ? { category } : {} }),
};

export default noticeService;
