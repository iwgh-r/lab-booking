import type { RouteObject } from "react-router";
import App from "./App";
import Apply from "./pages/Apply";
import Mine from "./pages/Mine";
import Admin from "./pages/Admin";

// Every page of the app is listed here, and only here.
export const routes: RouteObject[] = [
  {
    element: <App />,
    children: [
      { path: "/", element: <Apply /> },
      { path: "/mine", element: <Mine /> },
      { path: "/admin", element: <Admin /> },
      { path: "*", element: <Apply /> },
    ],
  },
];
