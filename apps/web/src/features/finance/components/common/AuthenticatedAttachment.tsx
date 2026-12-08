import { FileText, ExternalLink, Loader2 } from "lucide-react";
import { useAuthenticatedFileUrl } from "@finance/hooks/useAuthenticatedFile";
import { useT } from "../../../../lib/i18n";

interface AuthenticatedAttachmentProps {
  url: string;
  className?: string;
  imageClassName?: string;
}

function isImagePath(path: string): boolean {
  return /\.(jpg|jpeg|png|webp|heic)$/i.test(path);
}

/** Renders invoice/receipt attachments stored behind /api/files (Clerk JWT required). */
export function AuthenticatedAttachment({
  url,
  className,
  imageClassName,
}: AuthenticatedAttachmentProps) {
  const c = useT().finance.common;
  const { url: displayUrl, loading, error } = useAuthenticatedFileUrl(url);
  const isImage = isImagePath(url);

  if (loading) {
    return (
      <div
        className={`flex items-center justify-center p-8 text-text-muted ${className ?? ""}`}
      >
        <Loader2 className="h-6 w-6 animate-spin" aria-hidden />
      </div>
    );
  }

  if (error || !displayUrl) {
    return (
      <div
        className={`p-4 text-center text-[13px] text-text-muted ${className ?? ""}`}
      >
        {c.attachmentLoadError}
      </div>
    );
  }

  return (
    <div className={className}>
      {isImage ? (
        <a
          href={displayUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="block w-full cursor-zoom-in border-0 bg-transparent p-0"
        >
          <img
            src={displayUrl}
            alt={c.attachment}
            className={
              imageClassName ??
              "w-full max-h-[320px] object-contain hover:opacity-90 transition-opacity"
            }
          />
        </a>
      ) : (
        <a
          href={displayUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex w-full items-center gap-2 p-4 text-brand hover:bg-brand/5 transition-colors"
        >
          <FileText className="h-8 w-8 shrink-0" />
          <span className="text-[13px]">{c.viewPdf}</span>
        </a>
      )}
      <div className="flex items-center gap-2 px-3 py-2 border-t border-border">
        <a
          href={displayUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-11 items-center gap-1 text-[11px] text-brand hover:underline"
        >
          <ExternalLink className="h-3 w-3" />
          {c.openAttachment}
        </a>
      </div>
    </div>
  );
}
