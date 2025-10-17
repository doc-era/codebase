"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, CheckCircle, XCircle } from "lucide-react";
import { useHandleInstagramCallback } from "@/hooks/api/instagram/handle-callback.mutation";

function InstagramCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"loading" | "success" | "error">(
    "loading"
  );
  const [errorMessage, setErrorMessage] = useState("");

  const handleCallback = useHandleInstagramCallback();

  useEffect(() => {
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const error = searchParams.get("error");

    if (error) {
      setStatus("error");
      setErrorMessage(
        "Você cancelou a autorização ou ocorreu um erro no Facebook."
      );
      setTimeout(() => {
        router.push("/dashboard/settings");
      }, 3000);
      return;
    }

    if (!code || !state) {
      setStatus("error");
      setErrorMessage("Parâmetros de callback inválidos.");
      setTimeout(() => {
        router.push("/dashboard/settings");
      }, 3000);
      return;
    }

    // Process callback
    handleCallback.mutate(
      { code, state },
      {
        onSuccess: () => {
          setStatus("success");
          setTimeout(() => {
            router.push("/dashboard/settings");
          }, 2000);
        },
        onError: (error: unknown) => {
          setStatus("error");
          const message =
            (error as { response?: { data?: { message?: string } } }).response
              ?.data?.message || "Erro ao conectar Instagram";
          setErrorMessage(message);
          setTimeout(() => {
            router.push("/dashboard/settings");
          }, 3000);
        },
      }
    );
  }, [searchParams, handleCallback, router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-pink-50">
      <div className="max-w-md w-full mx-4">
        <div className="bg-white rounded-lg shadow-lg p-8">
          {status === "loading" && (
            <div className="text-center">
              <Loader2 className="h-12 w-12 animate-spin text-purple-600 mx-auto mb-4" />
              <h2 className="text-2xl font-bold mb-2">
                Conectando Instagram...
              </h2>
              <p className="text-gray-600">
                Por favor, aguarde enquanto processamos sua autenticação.
              </p>
            </div>
          )}

          {status === "success" && (
            <div className="text-center">
              <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-green-100 flex items-center justify-center">
                <CheckCircle className="h-8 w-8 text-green-600" />
              </div>
              <h2 className="text-2xl font-bold mb-2 text-green-600">
                Sucesso!
              </h2>
              <p className="text-gray-600">
                Instagram conectado com sucesso. Redirecionando...
              </p>
            </div>
          )}

          {status === "error" && (
            <div className="text-center">
              <div className="mx-auto mb-4 h-12 w-12 rounded-full bg-red-100 flex items-center justify-center">
                <XCircle className="h-8 w-8 text-red-600" />
              </div>
              <h2 className="text-2xl font-bold mb-2 text-red-600">Erro</h2>
              <p className="text-gray-600 mb-4">{errorMessage}</p>
              <p className="text-sm text-gray-500">
                Redirecionando para configurações...
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function InstagramCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-purple-50 to-pink-50">
          <div className="max-w-md w-full mx-4">
            <div className="bg-white rounded-lg shadow-lg p-8">
              <div className="text-center">
                <Loader2 className="h-12 w-12 animate-spin text-purple-600 mx-auto mb-4" />
                <h2 className="text-2xl font-bold mb-2">Carregando...</h2>
              </div>
            </div>
          </div>
        </div>
      }
    >
      <InstagramCallbackContent />
    </Suspense>
  );
}
