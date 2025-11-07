import { DocumentViewer } from "../document/DocumentViewer";
import { SignatureConfirmForm } from "../document/SignatureConfirmForm";

interface SignatureViewDocumentStepProps {
  documentUrl: string;
  cpf: string;
  setCpf: (cpf: string) => void;
  onExecuteSignature: () => void;
  isLoading: boolean;
}

export function SignatureViewDocumentStep({
  documentUrl,
  cpf,
  setCpf,
  onExecuteSignature,
  isLoading,
}: SignatureViewDocumentStepProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_400px]">
      <DocumentViewer documentUrl={documentUrl} />
      <SignatureConfirmForm
        cpf={cpf}
        setCpf={setCpf}
        onExecuteSignature={onExecuteSignature}
        isLoading={isLoading}
      />
    </div>
  );
}

