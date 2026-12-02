import { useState } from "react"

interface Props {
  src?: string
  className?: string
  onPhotoLoad?: () => void
  onPhotoError?: () => void
}

export default function SuretyPhoto({ src, className, onPhotoLoad, onPhotoError }: Props) {
  const [failedSource, setFailedSource] = useState<string>()
  const showFallback = !src || failedSource === src

  return (
    <img
      className={className}
      src={showFallback ? "/ProfileFallback.jpg" : src}
      alt={showFallback ? "Demo profile placeholder" : "LASRRA profile photo"}
      onLoad={showFallback ? undefined : onPhotoLoad}
      onError={showFallback ? undefined : () => {
        setFailedSource(src)
        onPhotoError?.()
      }}
    />
  )
}
