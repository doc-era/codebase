import axios from "axios";
import { env } from "next-runtime-env";

export const usePublicAxios = () => {
  const apiUrl = env("NEXT_PUBLIC_API_URL");

  const instance = axios.create({
    baseURL: apiUrl || "http://localhost:3001",
    timeout: 10000,
    headers: {
      "Content-Type": "application/json",
    },
  });

  return instance;
};
