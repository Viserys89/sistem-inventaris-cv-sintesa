import api from './api';

const reportService = {
  get: async (type, params = {}) => (await api.get(`/reports/${type}`, { params })).data,
};

export default reportService;
