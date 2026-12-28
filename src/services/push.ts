function urlBase64ToUint8Array(base64String: string): Uint8Array {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) {
    out[i] = raw.charCodeAt(i);
  }
  return out;
}

export type PushSubscribeCode =
  | "vapid_missing"
  | "unsupported"
  | "permission_denied"
  | "subscribed"
  | "error";

export async function subscribeToWebPush(): Promise<{
  ok: boolean;
  code: PushSubscribeCode;
  message: string;
}> {
  const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!vapidPublicKey) {
    return {
      ok: false,
      code: "vapid_missing",
      message: "Web Push indisponível no modo demonstração (chave VAPID ausente).",
    };
  }

  if (typeof window === "undefined" || !("serviceWorker" in navigator) || !("PushManager" in window)) {
    return {
      ok: false,
      code: "unsupported",
      message: "Este navegador não suporta notificações Web Push.",
    };
  }

  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    return {
      ok: false,
      code: "permission_denied",
      message: "Permissão de notificação negada no navegador.",
    };
  }

  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as BufferSource,
  });

  const json = subscription.toJSON();
  const res = await fetch("/api/push/subscribe", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      endpoint: json.endpoint,
      p256dh: json.keys?.p256dh,
      auth: json.keys?.auth,
    }),
  });

  if (!res.ok) {
    return {
      ok: false,
      code: "error",
      message: "Não foi possível salvar a inscrição de lembretes.",
    };
  }

  return {
    ok: true,
    code: "subscribed",
    message: "Lembretes ativados.",
  };
}
