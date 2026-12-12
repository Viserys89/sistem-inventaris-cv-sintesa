import api from './api';

const stockOpnameService = {
  create: async (data) => (await api.post('/stock-opnames', data)).data,
};

export default stockOpnameService;
