import type { RouteObject } from "react-router";
import App from "./App";
import Mine from "./pages/Mine";
import Rooms from "./pages/Rooms";
import Admin from "./pages/Admin";
import NewRequest from "./pages/NewRequest";

// Every page of the app is listed here, and only here. main.tsx builds the router from this
// array and exposes it as window.__baze.routes so the BAZE preview can list the pages.
// App (src/App.tsx) is the shell around every page; it renders the current page in <Outlet />.
// 앱은 작동하는 화면으로 연다: `/` 가 신청함(목록 + 서류)이고 새 신청서는 `/new` 다. `/mine` 은 옛 주소로 남겨 둔다.
export const routes: RouteObject[] = [
  {
    element: <App />,
    children: [
      { path: "/", element: <Mine /> },
      { path: "/mine", element: <Mine /> },
      { path: "/new", element: <NewRequest /> },
      { path: "/rooms", element: <Rooms /> },
      { path: "/admin", element: <Admin />, handle: { owner: true } },
      { path: "*", element: <Mine /> },
    ],
  },
];
