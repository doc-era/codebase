"use client";

import { useQuery } from "@tanstack/react-query";
import { useAxios } from "../useAxios";

interface ShopeeCredentials {
  id: string;
  userId: string;
  appId: string;
  createdAt: string;
}

export function useGetShopeeCredentials() {
  const axios = useAxios();

  return useQuery({
    queryKey: ["shopee-credentials"],
    queryFn: async (): Promise<ShopeeCredentials | null> => {
      try {
        const response = await axios.get("/shopee/credentials");
        return response.data;
      } catch (error: unknown) {
        // If no credentials exist, return null instead of throwing
        const axiosError = error as { response?: { status?: number } };
        if (axiosError.response?.status === 404) {
          return null;
        }
        throw error;
      }
    },
    retry: (failureCount, error: unknown) => {
      // Don't retry on 404 (no credentials found)
      const axiosError = error as { response?: { status?: number } };
      if (axiosError.response?.status === 404) {
        return false;
      }
      return failureCount < 3;
    },
  });
}
