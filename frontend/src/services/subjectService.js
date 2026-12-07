import api from './api.js';

const subjectService = {
  getCatalog: () => api.get('/curriculum/catalog'),
  previewSubjects: (branch, semester, programme, admissionBatch) =>
    api.get('/curriculum', { params: { branch, semester, programme, admissionBatch } }),
  getStudentCurriculum: (params = {}) => api.get('/curriculum', { params }),
  getProgrammeSubjects: (params = {}) =>
    api.get('/curriculum', { params: { ...params, scope: 'programme' } }),
  getAllSubjects: (params = {}) => api.get('/curriculum', { params: { ...params, all: true } }),
};

export default subjectService;
