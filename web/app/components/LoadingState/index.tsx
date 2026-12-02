import Spinner from "../Spinner"

export default function LoadingState() {
  return (
    <div className="flex h-[80vh] font-secondary items-center justify-center">
      <div className="animate-pulse">
        <Spinner />
      </div>
    </div>
  )
}
