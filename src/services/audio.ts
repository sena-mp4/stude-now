export const MAX_AUDIO_SECONDS = 90;

export interface AudioRecordingResult {
  blob: Blob;
  mime: string;
  base64: string;
  durationSeconds: number;
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = String(reader.result ?? "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Falha ao ler áudio"));
    reader.readAsDataURL(blob);
  });
}

export async function startAudioRecorder(
  onAutoStop?: (result: AudioRecordingResult) => void,
): Promise<{
  stop: () => Promise<AudioRecordingResult>;
  cancel: () => void;
}> {
  if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
    throw new Error("Gravação de áudio indisponível neste navegador.");
  }

  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
    ? "audio/webm;codecs=opus"
    : "audio/webm";
  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks: Blob[] = [];
  const startedAt = Date.now();
  let stopped = false;

  const done = new Promise<AudioRecordingResult>((resolve, reject) => {
    recorder.ondataavailable = (ev) => {
      if (ev.data.size > 0) chunks.push(ev.data);
    };
    recorder.onerror = () => {
      stream.getTracks().forEach((t) => t.stop());
      reject(new Error("Erro durante a gravação de áudio."));
    };
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      const blob = new Blob(chunks, { type: mimeType });
      const base64 = await blobToBase64(blob);
      const durationSeconds = Math.min(
        MAX_AUDIO_SECONDS,
        Math.round((Date.now() - startedAt) / 1000),
      );
      resolve({ blob, mime: blob.type || mimeType, base64, durationSeconds });
    };
  });

  const timer = window.setTimeout(async () => {
    if (!stopped && recorder.state !== "inactive") {
      stopped = true;
      recorder.stop();
      if (onAutoStop) {
        onAutoStop(await done);
      }
    }
  }, MAX_AUDIO_SECONDS * 1000);

  recorder.start();

  return {
    stop: async () => {
      window.clearTimeout(timer);
      if (!stopped && recorder.state !== "inactive") {
        stopped = true;
        recorder.stop();
      }
      return done;
    },
    cancel: () => {
      window.clearTimeout(timer);
      stopped = true;
      if (recorder.state !== "inactive") recorder.stop();
      stream.getTracks().forEach((t) => t.stop());
    },
  };
}
