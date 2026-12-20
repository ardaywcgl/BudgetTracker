import api from "./axiosInstance";

export const getMonthlySummary = (year, month) =>
  api.get("/api/summary/monthly", { params: { year, month } }).then((r) => r.data);
