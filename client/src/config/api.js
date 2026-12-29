import axios from "axios";

export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || "http://localhost:5000")
   .replace(/\/+$/, "")
   .replace(/\/api$/i, "");

export const logApiFailure = (context, error) => {
   const status = error?.response?.status;
   console.error(context, Number.isInteger(status) ? `HTTP ${status}` : "Request failed");
};

const api = axios.create({
   baseURL: API_BASE_URL,
   withCredentials: true,
   timeout: 60000, // 60 seconds timeout
});

export default api;
