import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json'
  }
});

api.interceptors.response.use(
  (response) => {
    if (response.data.success) {
      return response.data;
    }
    return Promise.reject(new Error(response.data.message || '请求失败'));
  },
  (error) => {
    const message = error.response?.data?.message || error.message || '网络错误';
    return Promise.reject(new Error(message));
  }
);

export const productApi = {
  getAll: (params) => api.get('/products', { params }),
  getById: (id) => api.get(`/products/${id}`),
  create: (data) => api.post('/products', data),
  update: (id, data) => api.put(`/products/${id}`, data),
  delete: (id) => api.delete(`/products/${id}`),
  getCategories: () => api.get('/products/categories/list')
};

export const replenishmentApi = {
  getRecommendations: () => api.get('/replenishment/recommendations'),
  generatePurchaseOrder: (data) => api.post('/replenishment/generate-purchase-order', data),
  generateMultiple: (data) => api.post('/replenishment/generate-multiple', data),
  calculate: (productId) => api.get(`/replenishment/calculate/${productId}`)
};

export const inventoryApi = {
  adjust: (data) => api.post('/inventory/adjust', data),
  inbound: (data) => api.post('/inventory/inbound', data),
  outbound: (data) => api.post('/inventory/outbound', data),
  getChanges: (params) => api.get('/inventory/changes', { params }),
  getStats: (params) => api.get('/inventory/stats', { params })
};

export const purchaseOrderApi = {
  getAll: (params) => api.get('/purchase-orders', { params }),
  getById: (id) => api.get(`/purchase-orders/${id}`),
  create: (data) => api.post('/purchase-orders', data),
  confirm: (id, data) => api.put(`/purchase-orders/${id}/confirm`, data),
  receive: (id, data) => api.put(`/purchase-orders/${id}/receive`, data),
  cancel: (id, data) => api.put(`/purchase-orders/${id}/cancel`, data),
  getStats: () => api.get('/purchase-orders/stats/summary')
};

export const dashboardApi = {
  getStats: () => api.get('/stats/dashboard')
};

export default api;
