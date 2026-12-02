import { useLoaderData, Link, type LoaderFunctionArgs } from "react-router"
import { requireRegistrar } from "~/services/auth"
import { review } from "~/services/repository"
import type { DemoInboxMessage } from "~/types/documents"
import styles from "./styles.module.css"

/** Returns only a recognized local public link. */
function messagePath(message: DemoInboxMessage): string | undefined {
  const candidate =
    message.path ??
    message.body.match(/(?:https?:\/\/[^\s/]+)?\/(?:n|s)\/[A-Za-z0-9_-]+/)?.[0]
  if (!candidate) return undefined
  try {
    const url = new URL(candidate, window.location.origin)
    if (
      url.origin !== window.location.origin ||
      !/^\/(n|s)\/[A-Za-z0-9_-]+$/.test(url.pathname) ||
      url.search ||
      url.hash
    )
      return undefined
    return url.pathname
  } catch {
    return undefined
  }
}
/** Loads one bounded page of registrar-only simulated messages.
 * @param args The current inbox URL.
 * @return The page and whether there are older messages.
 */
export async function demoInboxLoader({ request }: LoaderFunctionArgs) {
  await requireRegistrar()
  const url = new URL(request.url)
  const selectedPage = Number(url.searchParams.get("page") ?? "1")
  const page = Number.isSafeInteger(selectedPage) && selectedPage >= 1 && selectedPage <= 1_000_000
    ? selectedPage
    : 1
  const inbox = await review.listInbox(page)
  return { ...inbox, page }
}
export default function DemoInbox() {
  const { messages, page, hasNext } = useLoaderData<typeof demoInboxLoader>()
  return (
    <section className={styles.page}>
      <Link to="/app/cases">← Back to requests</Link>
      <h1>Demo inbox</h1>
      <p>Simulated messages. No real SMS or email is sent.</p>
      {messages.length === 0 && <p>{page === 1 ? "No messages yet." : "No messages on this page."}</p>}
      {messages.map((message) => {
        const path = messagePath(message)
        return (
          <article className={styles.message} key={message.id}>
            <strong>
              {message.channel.toUpperCase()} · {message.toMasked}
            </strong>
            <time>{new Date(message.createdAt).toLocaleString()}</time>
            <p>{message.body}</p>
            {path && (
              <Link to={path}>
                {path.startsWith("/s/")
                  ? "Open confirmation link"
                  : "Open case link"}
              </Link>
            )}
          </article>
        )
      })}
      {(page > 1 || hasNext) && (
        <nav className={styles.pagination} aria-label="Demo inbox pages">
          {page > 1 && <Link to={`?page=${page - 1}`}>Newer messages</Link>}
          <span>Page {page}</span>
          {hasNext && <Link to={`?page=${page + 1}`}>Older messages</Link>}
        </nav>
      )}
    </section>
  )
}
