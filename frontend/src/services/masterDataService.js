import api from './api';

const masterDataService = {
  getProjects: async () => (await api.get('/projects')).data,
  createProject: async (data) => (await api.post('/projects', data)).data,
  updateProject: async (id, data) => (await api.put(`/projects/${id}`, data)).data,
  updateProjectStatus: async (id, status) => (await api.patch(`/projects/${id}/status`, { status })).data,
  deleteProject: async (id) => (await api.delete(`/projects/${id}`)).data,
  getSuppliers: async () => (await api.get('/suppliers')).data,
  createSupplier: async (data) => (await api.post('/suppliers', data)).data,
  updateSupplier: async (id, data) => (await api.put(`/suppliers/${id}`, data)).data,
  deleteSupplier: async (id) => (await api.delete(`/suppliers/${id}`)).data,
};

export default masterDataService;
