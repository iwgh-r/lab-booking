// 선생님 화면 비밀번호. 이 기기에만 저장하고, 요청 헤더에는 encodeURIComponent 로 싣는다(한글 비밀번호 대비).
import { api } from "./api";

const KEY = "lab.admin";
export const getToken = () => { try { return localStorage.getItem(KEY) ?? ""; } catch { return ""; } };
export const setToken = (t: string) => { try { t ? localStorage.setItem(KEY, t) : localStorage.removeItem(KEY); } catch { /* 무시 */ } };
const NAME = "lab.teacher";
export const getTeacher = () => { try { return localStorage.getItem(NAME) ?? ""; } catch { return ""; } };
export const setTeacher = (n: string) => { try { localStorage.setItem(NAME, n); } catch { /* 무시 */ } };
export const ownerApi = <T,>(path: string, init: RequestInit = {}) =>
  api<T>(path, { ...init, headers: { authorization: `Bearer ${encodeURIComponent(getToken())}`, "x-teacher": encodeURIComponent(getTeacher()), ...(init.headers ?? {}) } });
