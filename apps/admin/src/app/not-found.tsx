import { Poster } from "@/components/poster"
import { ButtonLink } from "@/components/ui/button"

export default function NotFound() {
  return (
    <Poster title="Page not found" text="This page or invoice doesn’t exist. It may have been deleted.">
      <ButtonLink variant="primary" href="/" className="mt-7">
        Go to invoices
      </ButtonLink>
    </Poster>
  )
}
