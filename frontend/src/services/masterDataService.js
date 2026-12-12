import api from './api';

const masterDataService = {
  getProjects: async () => (await api.get('/projects')).data,
  createProject: async (data) => (await api.post('/projects', data)).data,
  getSuppliers: async () => (await api.get('/suppliers')).data,
  createSupplier: async (data) => (await api.post('/suppliers', data)).data,
};

export default masterDataService;
