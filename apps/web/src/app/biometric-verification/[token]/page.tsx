'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { BiometricVerificationFlow } from '@/components/biometric-verification/BiometricVerificationFlow';

export default function BiometricVerificationPage() {
  const params = useParams();
  const token = params?.token as string;
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Validate token exists
    if (!token) {
      setError('Token de verificação inválido');
      setIsLoading(false);
      return;
    }

    // Check token format (should be 64 char hex)
    if (!/^[a-f0-9]{64}$/i.test(token)) {
      setError('Token de verificação com formato inválido');
      setIsLoading(false);
      return;
    }

    setIsLoading(false);
  }, [token]);

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-100">
        <div className="text-center">
          <div className="mx-auto h-12 w-12 animate-spin rounded-full border-4 border-indigo-600 border-t-transparent"></div>
          <p className="mt-4 text-gray-600">Carregando...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-red-50 to-pink-100 p-4">
        <div className="w-full max-w-md rounded-lg bg-white p-8 shadow-xl">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
            <svg
              className="h-6 w-6 text-red-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </div>
          <h1 className="mb-2 text-2xl font-bold text-gray-900">Erro</h1>
          <p className="text-gray-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100">
      <BiometricVerificationFlow token={token} />
    </div>
  );
}

