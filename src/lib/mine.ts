import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "./api";
import { dropSession } from "./student";

export type Booking = { id: number; code: string; team: string; student: string; teacher: string; room: string; date: string; slots: string[]; status: string; is_public: number; reply: string | null; decided_by?: string | null; seen_at?: string | null; decided_at: string | null; created_at: string };


export function useMine(userObj: { sid: string } | null) {
  const user = userObj ? userObj.sid : null;
  const [bookings, setBookings] = useState<Booking[] | null>(null);
  const busy = useRef(false);
  const load = useCallback(async () => {
    if (!user) { setBookings([]); return; }
    try { setBookings((await api<{ bookings: Booking[] }>("/api/mine")).bookings); } catch (e) { if ((e as { status?: number }).status === 403) dropSession(); setBookings(b => b ?? []); }
  }, [user]);
  useEffect(() => { load(); const t = setInterval(load, 20000); return () => clearInterval(t); }, [load]);
  // 새 답변 = 수락·거절됐고, 학생이 아직 신청 현황에서 확인하지 않은 것(서버에 기록).
  const unseen = (bookings ?? []).filter(b => (b.status === "approved" || b.status === "rejected") && b.decided_at && b.seen_at !== b.decided_at);
  const markSeen = useCallback(async () => {
    if (busy.current || !user) return;
    busy.current = true;
    try { await api("/api/mine/seen", { method: "POST" }); setBookings(bs => bs && bs.map(b => (b.decided_at ? { ...b, seen_at: b.decided_at } : b))); } catch { /* 다음에 다시 */ }
    busy.current = false;
  }, [user]);
  return { bookings, unseen, markSeen, reload: load };
}
