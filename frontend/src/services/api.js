import { getApiBaseUrl } from './config';

const API_BASE_URL = `${getApiBaseUrl()}/api/v1`;

const getHeaders = (isFormData = false) => {
  const token = localStorage.getItem('access_token');
  const headers = {};
  if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
};


const api = {
  get: async (endpoint) => {
    // strip leading slash from endpoint if present since API_BASE_URL doesn't have a trailing slash
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'GET',
      headers: getHeaders(),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return { data };
  },

  post: async (endpoint, payload) => {
    const path = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    const isFormData = typeof FormData !== 'undefined' && payload instanceof FormData;
    const response = await fetch(`${API_BASE_URL}${path}`, {
      method: 'POST',
      headers: getHeaders(isFormData),
      body: isFormData ? payload : JSON.stringify(payload)
    });

    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    const data = await response.json();
    return { data };
  }
};

export default api;
