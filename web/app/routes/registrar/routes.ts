import { redirect, type RouteObject } from "react-router"
import CaseDetail, { caseDetailLoader } from "./CaseDetail"
import VerificationReport from "./VerificationReport"
import DemoInbox, { demoInboxLoader } from "./DemoInbox"
import RouteError from "~/components/RouteError"
import RegistrarLayout, { registrarLayoutLoader } from "~/layouts/RegistrarLayout"
import CaseCreated from "./CaseCreated"
import CaseList, { caseListLoader } from "./CaseList"
import NewCase from "./NewCase"
import { newCaseAction } from "./NewCase/action"

export const registrarRoutes: RouteObject = {
  path: "app",
  Component: RegistrarLayout,
  loader: registrarLayoutLoader,
  ErrorBoundary: RouteError,
  children: [
    {
      index: true,
      loader: () => redirect("/app/cases"),
    },
    { path: "inbox", Component: DemoInbox, loader: demoInboxLoader },
    {
      path: "cases",
      children: [
        {
          index: true,
          Component: CaseList,
          loader: caseListLoader,
        },
        {
          path: "new",
          Component: NewCase,
          action: newCaseAction,
        },
        { path: ":caseId", Component: CaseDetail, loader: caseDetailLoader },
        { path: ":caseId/report", Component: VerificationReport, loader: caseDetailLoader },
        {
          path: ":caseId/created",
          Component: CaseCreated,
        },
      ],
    },
  ],
}
