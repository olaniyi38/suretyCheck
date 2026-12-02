import { Activity } from "lucide-react"

export default function EmptyState({
  title = "Nothing to show yet",
  description = "There’s no information available here at the moment. Check back later as new activity and updates come in.",
  height = "h-125",
}: {
  title?: string
  description?: string
  height?: string
}) {
  return (
    <div
      className={`my-5 flex ${height} mx-auto w-[90%]   flex-col items-center justify-center rounded-2xl border border-gray-200 bg-blue-40 px-6 text-center`}>
      <Activity className=" mb-4 animate-pulse text-3xl" />

      <h2 className="  text-xl  font-semibold">{title}</h2>

      <p className="text-dark-gray mt-2 text-sm text-[#62748e] max-w-md">{description}</p>
    </div>
  )
}
