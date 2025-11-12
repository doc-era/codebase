'use client';

interface VerificationResultProps {
  result: {
    success: boolean;
    isMatch: boolean;
    similarityScore: number;
    confidenceScore: number;
    message: string;
    status: string;
  };
}

export function VerificationResult({ result }: VerificationResultProps) {
  const { success, isMatch, similarityScore, confidenceScore, message } = result;

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-8 shadow-xl">
        {/* Success Icon */}
        {isMatch ? (
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-green-100">
            <svg
              className="h-10 w-10 text-green-600"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 13l4 4L19 7"
              />
            </svg>
          </div>
        ) : (
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-red-100">
            <svg
              className="h-10 w-10 text-red-600"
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
        )}

        {/* Title */}
        <h2
          className={`mb-4 text-center text-2xl font-bold ${
            isMatch ? 'text-green-900' : 'text-red-900'
          }`}
        >
          {isMatch ? 'Verificação Bem-Sucedida!' : 'Verificação Falhou'}
        </h2>

        {/* Message */}
        <p className="mb-6 text-center text-gray-600">{message}</p>

        {/* Scores */}
        {isMatch && (
          <div className="mb-6 space-y-3 rounded-lg bg-gray-50 p-4">
            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-medium text-gray-700">
                  Similaridade
                </span>
                <span className="font-semibold text-gray-900">
                  {similarityScore.toFixed(1)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full bg-green-500 transition-all"
                  style={{ width: `${similarityScore}%` }}
                ></div>
              </div>
            </div>

            <div>
              <div className="mb-1 flex justify-between text-sm">
                <span className="font-medium text-gray-700">
                  Confiança
                </span>
                <span className="font-semibold text-gray-900">
                  {confidenceScore.toFixed(1)}%
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full bg-blue-500 transition-all"
                  style={{ width: `${confidenceScore}%` }}
                ></div>
              </div>
            </div>
          </div>
        )}

        {/* Info Box */}
        <div
          className={`rounded-lg p-4 ${
            isMatch ? 'bg-green-50' : 'bg-red-50'
          }`}
        >
          <p
            className={`text-sm ${
              isMatch ? 'text-green-800' : 'text-red-800'
            }`}
          >
            {isMatch ? (
              <>
                <strong>✓ Identidade confirmada!</strong> Sua verificação
                biométrica foi concluída com sucesso. Este processo foi
                registrado com segurança.
              </>
            ) : (
              <>
                <strong>⚠ Verificação não realizada.</strong> As fotos não
                puderam ser comparadas com sucesso. Por favor, tente novamente
                com fotos mais nítidas e bem iluminadas, ou entre em contato
                com o suporte.
              </>
            )}
          </p>
        </div>

        {/* Close Button */}
        <button
          onClick={() => window.close()}
          className={`mt-6 w-full rounded-lg px-6 py-3 font-semibold text-white shadow-md transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 ${
            isMatch
              ? 'bg-green-600 hover:bg-green-700 focus:ring-green-500'
              : 'bg-gray-600 hover:bg-gray-700 focus:ring-gray-500'
          }`}
        >
          Fechar
        </button>
      </div>
    </div>
  );
}

