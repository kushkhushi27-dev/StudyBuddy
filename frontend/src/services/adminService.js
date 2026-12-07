import api from './api.js';

const adminService = {
  getStats: () => api.get('/admin/stats'),
  getUsers: (search = '') => api.get('/admin/users', { params: { search } }),
  getExams: () => api.get('/admin/exams'),
  createExam: (data) => api.post('/admin/exams', data),
  updateExam: (id, data) => api.put(`/admin/exams/${id}`, data),
  deleteExam: (id) => api.delete(`/admin/exams/${id}`),
  getNotices: () => api.get('/admin/notices'),
  createNotice: (data) => api.post('/admin/notices', data),
  deleteNotice: (id) => api.delete(`/admin/notices/${id}`),
  getResources: () => api.get('/admin/resources'),
  createResource: (data) => api.post('/admin/resources', data),
  deleteResource: (id) => api.delete(`/admin/resources/${id}`),
  getCurriculum: (params = {}) => api.get('/admin/curriculum', { params }),
  createCurriculumSubject: (data) => api.post('/admin/curriculum', data),
  updateCurriculumSubject: (id, data) => api.put(`/admin/curriculum/${id}`, data),
  deleteCurriculumSubject: (id) => api.delete(`/admin/curriculum/${id}`),
  broadcastAnnouncement: (data) => api.post('/admin/announcements', data),
};

export default adminService;
