import type { RouteObject } from "react-router"
import Login from "./Login"
import { loginAction, loginLoader } from "./Login/action"

export const loginRoutes: RouteObject = {
  path: "login",
  Component: Login,
  loader: loginLoader,
  action: loginAction,
}
