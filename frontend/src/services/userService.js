import api from './api';

const userService = {
  getUsers: async () => (await api.get('/users')).data,
  createUser: async (data) => (await api.post('/users', data)).data,
  updateUser: async (id, data) => (await api.patch(`/users/${id}`, data)).data,
  resetPassword: async (id, password) => (await api.post(`/users/${id}/reset-password`, { password })).data,
};

export default userService;
