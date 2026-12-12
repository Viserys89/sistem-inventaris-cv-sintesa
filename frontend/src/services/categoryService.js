import api from './api';

const categoryService = {
  getAll: async () => (await api.get('/categories')).data,
  create: async (data) => (await api.post('/categories', data)).data,
  update: async (id, data) => (await api.put(`/categories/${id}`, data)).data,
  remove: async (id) => (await api.delete(`/categories/${id}`)).data,
};

export default categoryService;
