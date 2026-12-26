"use client"

import { Poster } from "@/components/poster"
import { Button } from "@/components/ui/button"

export default function PageError() {
  return (
    <Poster title="Didn’t load" text="Something went wrong on our side. Nothing you saved is lost.">
      <Button variant="primary" className="mt-7" onClick={() => location.reload()}>
        Try again
      </Button>
    </Poster>
  )
}
