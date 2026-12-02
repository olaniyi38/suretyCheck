import type { RouteObject } from "react-router"
import { logoutAction } from "./action"

export const logoutRoutes: RouteObject = {
  path: "logout",
  action: logoutAction,
}
