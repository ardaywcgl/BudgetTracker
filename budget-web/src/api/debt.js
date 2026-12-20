import api from "./axiosInstance";

export const getDebts = () => api.get("/api/debts").then((r) => r.data);
export const getDebt = (id) => api.get(`/api/debts/${id}`).then((r) => r.data);
export const createDebt = (data) => api.post("/api/debts", data).then((r) => r.data);
export const deleteDebt = (id) => api.delete(`/api/debts/${id}`).then((r) => r.data);
export const addPayment = (id, data) => api.post(`/api/debts/${id}/payments`, data).then((r) => r.data);
export const simulateDebt = (id, data) => api.post(`/api/debts/${id}/simulate`, data).then((r) => r.data);
