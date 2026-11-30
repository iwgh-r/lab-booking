import { api } from "./api";
import { getToken } from "./admin";

export const pushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
export const pushDenied = () => pushSupported() && Notification.permission === "denied";

const keyBytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));

async function subscription() {
  const reg = await navigator.serviceWorker.register("/sw.js");
  await navigator.serviceWorker.ready;
  const existing = await reg.pushManager.getSubscription();
  if (existing) return existing;
  const { key } = await api<{ key: string }>("/api/push/key");
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

/** 알림 권한을 묻는다(버튼을 누른 직후에 불러야 한다). */
export async function askPermission() {
  if (!pushSupported()) return false;
  return (Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission) === "granted";
}

/** 이 기기를 알림 대상으로 등록한다. 학생은 계정, 선생님은 비밀번호로 묶는다. */
export async function register(target: { student: true } | { admin: true }) {
  if (!(await askPermission())) return false;
  const sub = (await subscription()).toJSON();
  if ("admin" in target) await api("/api/admin/push/subscribe", { method: "POST", body: JSON.stringify(sub), headers: { authorization: `Bearer ${encodeURIComponent(getToken())}` } });
  else await api("/api/push/subscribe", { method: "POST", body: JSON.stringify(sub) });
  return true;
}
