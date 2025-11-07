import { FileText } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

interface DocumentViewerProps {
  documentUrl: string;
}

export function DocumentViewer({ documentUrl }: DocumentViewerProps) {
  return (
    <Card className="lg:sticky lg:top-20 lg:self-start">
      <CardHeader className="pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
            <FileText className="h-5 w-5 text-primary" />
          </div>
          <div className="flex-1">
            <CardTitle className="text-lg">Visualizar Documento</CardTitle>
            <CardDescription>
              Revise o documento antes de assinar
            </CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        <div
          className="border-t overflow-hidden bg-gray-50"
          style={{ height: "calc(100vh - 16rem)" }}
        >
          <iframe
            src={documentUrl}
            className="w-full h-full"
            title="Documento para assinatura"
          />
        </div>
      </CardContent>
    </Card>
  );
}
