import { Link, useLoaderData } from "react-router"
import { Building2, FileText, Lock, Plus, ShieldCheck } from "lucide-react"
import Button from "~/components/Button"
import PageHeader from "~/components/PageHeader"
import { toCaseListItem } from "~/lib/caseViews"
import { requireRegistrar } from "~/services/auth"
import { repository } from "~/services/repository"
import type { CaseListPageData } from "~/types/views"
import CaseRow from "./CaseRow"
import styles from "./styles.module.css"

/**
 * Loads the registrar's requests table.
 *
 * @return The derived rows and their count.
 */
export function caseListLoader(): Promise<CaseListPageData> {
  return requireRegistrar().then(() => repository.listCases()).then((cases) => {
    return {
      items: cases.map((caseDoc) => toCaseListItem(caseDoc)),
      count: cases.length,
    }
  })
}

const CaseList = () => {
  const { items, count } = useLoaderData<CaseListPageData>()

  return (
    <div className={styles.page}>
      <p className={styles.breadcrumb}>
        <Building2 className={styles.breadcrumbIcon} aria-hidden="true" />
        Ikeja Magistrate Court
        <span className={styles.breadcrumbDivider}>/</span>
        <span className={styles.breadcrumbCurrent}>Registry</span>
      </p>

      <PageHeader
        title="Surety Requests"
        description="Manage bail surety requests and track residency verification."
        actions={
          <Button variant="brand" nativeButton={false} render={<Link to="/app/cases/new" />}>
            <Plus className={styles.actionIcon} aria-hidden="true" />
            New surety request
          </Button>
        }
      />

      <div className={styles.toolbar}>
        <div className={styles.tabs}>
          <span className={styles.tabActive}>
            All requests
            <span className={styles.tabCount}>{count}</span>
          </span>
        </div>
        <p className={styles.liveNote}>
          <span className={styles.liveDot} aria-hidden="true" />
          Updates live in this demo
        </p>
      </div>

      {count === 0 ? (
        <section className={styles.empty}>
          <FileText className={styles.emptyIcon} aria-hidden="true" />
          <h2 className={styles.emptyTitle}>No surety requests yet</h2>
          <p className={styles.emptyText}>Create the first request to start collecting sureties.</p>
          <Button variant="brand" nativeButton={false} render={<Link to="/app/cases/new" />}>
            <Plus className={styles.actionIcon} aria-hidden="true" />
            New surety request
          </Button>
        </section>
      ) : (
        <>
          <section className={styles.tableCard}>
            <div className={styles.tableScroller}>
              <table className={styles.table}>
                <colgroup>
                  <col className={styles.chargeColumn} />
                  <col className={styles.defendantColumn} />
                  <col className={styles.courtColumn} />
                  <col className={styles.suretiesColumn} />
                  <col className={styles.statusColumn} />
                  <col className={styles.bailColumn} />
                  <col className={styles.controlColumn} />
                </colgroup>
                <thead>
                  <tr>
                    <th scope="col">Charge number</th>
                    <th scope="col">Defendant</th>
                    <th scope="col">Court</th>
                    <th scope="col">Accepted sureties</th>
                    <th scope="col">Status</th>
                    <th scope="col">Bail granted</th>
                    <th scope="col">
                      <span className={styles.visuallyHidden}>Case page</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <CaseRow key={item.caseId} item={item} />
                  ))}
                </tbody>
              </table>
            </div>

            <div className={styles.tableFooter}>
              <span>{count} requests</span>
              <span className={styles.footerNote}>
                <Lock className={styles.footerIcon} aria-hidden="true" />
                Only court staff can view verification details
              </span>
            </div>
          </section>

          <section className={styles.disclaimer}>
            <ShieldCheck className={styles.disclaimerIcon} aria-hidden="true" />
            <p className={styles.disclaimerText}>
              SuretyCheck supports residency verification only. The court performs the face check and
              makes the final decision. Other bail conditions remain with the court.
            </p>
          </section>
        </>
      )}
    </div>
  )
}

export default CaseList
