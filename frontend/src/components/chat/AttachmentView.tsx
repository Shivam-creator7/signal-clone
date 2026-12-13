/* eslint-disable @next/next/no-img-element -- Authenticated file previews use temporary object URLs. */
import { useEffect, useState } from "react";
import type { Attachment, Message } from "@/types/message";
import { apiRequest, reason } from "@/services/api";
import { useToast } from "@/hooks/useToast";
import { Dialog } from "../shared/Dialog";

export function AttachmentView({ message }: { message: Message }) {
  const [url, setUrl] = useState("");
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const toast = useToast();
  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    apiRequest<Attachment>(
      `/conversations/${message.conversation_id}/messages/${message.id}/attachment`,
      { signal: controller.signal },
    )
      .then((file) => {
        if (controller.signal.aborted) return;
        const bytes = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
        objectUrl = URL.createObjectURL(
          new Blob([bytes], { type: file.media_type }),
        );
        setUrl(objectUrl);
        setError("");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(reason(e));
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [message.id, message.conversation_id, attempt]);
  const file = message.attachment!;
  if (error)
    return (
      <button
        className="file-card"
        onClick={() => {
          toast(error);
          setAttempt((n) => n + 1);
        }}
      >
        Retry attachment · {file.name}
      </button>
    );
  if (!url)
    return (
      <div className="file-card" role="status">
        Loading {file.name}…
      </div>
    );
  return (
    <div className="file-card">
      {file.media_type.startsWith("image/") && (
        <button aria-label="Preview image" onClick={() => setExpanded(true)}>
          <img className="attachment-image" src={url} alt={file.name} />
        </button>
      )}
      <a href={url} download={file.name}>
        ↓ {file.name}
      </a>
      {expanded && (
        <Dialog title="Image preview" close={() => setExpanded(false)}>
          <img className="expanded-image" src={url} alt={file.name} />
          <a href={url} download={file.name}>
            Download {file.name}
          </a>
        </Dialog>
      )}
    </div>
  );
}
