import axios from 'axios';
const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || 'http://localhost:5000/api' });
export const uploadInvoice = (file) => {
  const body = new FormData();
  body.append('file', file);
  return api.post('/invoices/extract', body).then(r => r.data.invoice);
};
export const getInvoices = () => api.get('/invoices').then(r => r.data.invoices);
export const reviewInvoice = (id, payload) => api.patch(`/invoices/${id}/review`, payload).then(r => r.data.invoice);
