import { useCallback, useSyncExternalStore } from "react";
import { api } from "./api";

export type Student = { sid: string; name: string };
const TOKEN = "lab.student", USER = "lab.studentUser";
const subs = new Set<() => void>();
const emit = () => subs.forEach(f => f());
const get = (k: string) => { try { return localStorage.getItem(k) ?? ""; } catch { return ""; } };
const set = (k: string, v: string) => { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* 저장소가 막힌 브라우저 */ } };

export function useStudent() {
  const raw = useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => (get(TOKEN) ? get(USER) : ""));
  const user: Student | null = raw ? JSON.parse(raw) : null;
  const login = useCallback(async (v: { sid: string; name: string }) => {
    const r = await api<{ token: string; sid: string; name: string }>("/api/student/login", { method: "POST", body: JSON.stringify(v) });
    await new Promise(res => setTimeout(res, 800));
    set(TOKEN, r.token); set(USER, JSON.stringify({ sid: r.sid, name: r.name })); emit();
  }, []);
  const logout = useCallback(() => { set(TOKEN, ""); set(USER, ""); emit(); }, []);
  return { user, login, logout };
}

/** 로그인이 풀렸을 때(서버가 403) 화면을 로그아웃 상태로 돌린다. */
export const dropSession = () => { set(TOKEN, ""); set(USER, ""); emit(); };
