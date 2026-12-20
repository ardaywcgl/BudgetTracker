import api from "./axiosInstance";

export const getWallets = () => api.get("/api/wallets").then((r) => r.data);
export const createWallet = (data) => api.post("/api/wallets", data).then((r) => r.data);
export const updateWallet = (id, data) => api.put(`/api/wallets/${id}`, data).then((r) => r.data);
export const deleteWallet = (id) => api.delete(`/api/wallets/${id}`).then((r) => r.data);
