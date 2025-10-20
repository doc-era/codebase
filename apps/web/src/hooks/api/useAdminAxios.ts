import axios, { AxiosResponse, AxiosError } from "axios";
import { env } from "next-runtime-env";

export const useAdminAxios = () => {
  const apiUrl = env("NEXT_PUBLIC_API_URL");

  const instance = axios.create({
    baseURL: apiUrl || "http://localhost:3001",
    timeout: 10000,
    headers: {
      "Content-Type": "application/json",
    },
  });

  // Request interceptor
  instance.interceptors.request.use(
    (config) => {
      // Add admin auth token if available
      if (typeof window !== "undefined") {
        const token = localStorage.getItem("adminAccessToken");
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  // Response interceptor
  instance.interceptors.response.use(
    (response: AxiosResponse) => {
      return response;
    },
    (error: AxiosError) => {
      // Handle 401 errors (unauthorized)
      if (error.response?.status === 401) {
        if (typeof window !== "undefined") {
          localStorage.removeItem("adminAccessToken");
          localStorage.removeItem("admin");
          window.location.href = "/admin/auth/login";
        }
      }
      return Promise.reject(error);
    }
  );

  return instance;
};
