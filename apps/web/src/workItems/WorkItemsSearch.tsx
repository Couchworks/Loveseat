import { useState, type Ref } from 'react'
import { Input } from '@/components/ui/Input'
import { Label } from '@/components/ui/Label'

export function WorkItemsSearch({
  q,
  onSearch,
  ref,
}: {
  q?: string
  onSearch: (q: string) => void
  ref?: Ref<HTMLInputElement>
}) {
  // The router commits search changes asynchronously, so an input bound straight to the URL would drop keystrokes
  // and jump the caret. Local text only follows the URL when the search is cleared from outside.
  const [text, setText] = useState(q ?? '')
  const [seenQ, setSeenQ] = useState(q)
  if (q !== seenQ) {
    setSeenQ(q)
    if (q === undefined) setText('')
  }
  return (
    <>
      <Label htmlFor="work-items-search" className="sr-only">
        Search Work Items
      </Label>
      <Input
        ref={ref}
        id="work-items-search"
        type="search"
        placeholder="Search by key or title"
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          onSearch(event.target.value)
        }}
      />
    </>
  )
}
