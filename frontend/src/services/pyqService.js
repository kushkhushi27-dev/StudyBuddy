import api from './api.js';

const pyqService = {
  // Full catalog: semesters > subjects > papers > files
  getCatalog: (refresh = false) => api.get('/pyq', { params: refresh ? { refresh: true } : undefined }),
  // Files are fetched through axios (as a blob) so the auth token is sent with the request
  getFileBlob: (id, download = false) =>
    api.get(`/pyq/files/${id}`, { responseType: 'blob', params: download ? { download: 1 } : undefined }),
};

export default pyqService;
