import api from "./axiosInstance";

export const getCategories = () => api.get("/api/categories").then((r) => r.data);
export const createCategory = (name) => api.post("/api/categories", { name }).then((r) => r.data);
