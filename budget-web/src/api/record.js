import api from "./axiosInstance";

export const getRecords = (params) => api.get("/api/records", { params }).then((r) => r.data);
export const createRecord = (data) => api.post("/api/records", data).then((r) => r.data);
export const updateRecord = (id, data) => api.put(`/api/records/${id}`, data).then((r) => r.data);
export const deleteRecord = (id) => api.delete(`/api/records/${id}`).then((r) => r.data);
