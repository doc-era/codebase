'use client';

import { useState, useEffect } from 'react';

interface PhotoPreviewProps {
  documentPhoto: File | null;
  selfiePhoto: File | null;
  onRetakeDocument: () => void;
  onRetakeSelfie: () => void;
  onSubmit: () => void;
  error: string | null;
}

export function PhotoPreview({
  documentPhoto,
  selfiePhoto,
  onRetakeDocument,
  onRetakeSelfie,
  onSubmit,
  error,
}: PhotoPreviewProps) {
  const [documentPreview, setDocumentPreview] = useState<string | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);

  useEffect(() => {
    if (documentPhoto) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setDocumentPreview(reader.result as string);
      };
      reader.readAsDataURL(documentPhoto);
    }
  }, [documentPhoto]);

  useEffect(() => {
    if (selfiePhoto) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setSelfiePreview(reader.result as string);
      };
      reader.readAsDataURL(selfiePhoto);
    }
  }, [selfiePhoto]);

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-lg bg-white p-6 shadow-xl">
        <h2 className="mb-2 text-2xl font-bold text-gray-900">
          Revisar Fotos
        </h2>
        <p className="mb-6 text-gray-600">
          Verifique se as fotos estão nítidas e bem iluminadas antes de enviar.
        </p>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 p-4 text-red-800">
            {error}
          </div>
        )}

        <div className="mb-6 space-y-4">
          {/* Document Photo */}
          <div className="rounded-lg border-2 border-gray-200 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Documento</h3>
              <button
                onClick={onRetakeDocument}
                className="text-sm text-indigo-600 hover:text-indigo-700"
              >
                Tirar Novamente
              </button>
            </div>
            {documentPreview && (
              <div className="overflow-hidden rounded-lg">
                <img
                  src={documentPreview}
                  alt="Document"
                  className="w-full"
                />
              </div>
            )}
          </div>

          {/* Selfie Photo */}
          <div className="rounded-lg border-2 border-gray-200 p-4">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold text-gray-900">Selfie</h3>
              <button
                onClick={onRetakeSelfie}
                className="text-sm text-indigo-600 hover:text-indigo-700"
              >
                Tirar Novamente
              </button>
            </div>
            {selfiePreview && (
              <div className="overflow-hidden rounded-lg">
                <img
                  src={selfiePreview}
                  alt="Selfie"
                  className="w-full"
                />
              </div>
            )}
          </div>
        </div>

        <div className="rounded-lg bg-yellow-50 p-4 mb-6">
          <p className="text-sm text-yellow-800">
            <strong>Atenção:</strong> Ao clicar em "Enviar para Verificação", suas
            fotos serão comparadas para confirmar sua identidade. Certifique-se de
            que as imagens estão corretas.
          </p>
        </div>

        <button
          onClick={onSubmit}
          disabled={!documentPhoto || !selfiePhoto}
          className="w-full rounded-lg bg-indigo-600 px-6 py-3 font-semibold text-white shadow-md transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-gray-300 disabled:text-gray-500"
        >
          Enviar para Verificação
        </button>
      </div>
    </div>
  );
}

