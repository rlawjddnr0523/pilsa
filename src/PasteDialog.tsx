import { useEffect, useRef, useState, type FormEvent } from 'react'
import { normalize } from './normalize'

interface PasteDialogProps {
  /** 정규화한 원문으로 판을 시작한다. */
  onStart: (source: string) => void
  onClose: () => void
}

/**
 * 글을 붙여넣는 모달 대화상자. 열려 있는 동안 뒤의 판은 입력을 받지 않는다.
 * 안의 입력란은 평범한 입력란이라 OS 입력기가 평소대로 동작한다.
 */
export function PasteDialog({ onStart, onClose }: PasteDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [empty, setEmpty] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const text = new FormData(event.currentTarget).get('text') as string
    const source = normalize(text)
    if (source === '') {
      setEmpty(true)
      return
    }
    onStart(source)
  }

  return (
    <dialog ref={dialogRef} aria-label="글 붙여넣기" onClose={onClose}>
      <form onSubmit={submit}>
        <textarea
          name="text"
          aria-label="붙여넣을 글"
          rows={8}
          cols={50}
          onChange={() => setEmpty(false)}
        />
        {empty && <p role="alert">칠 수 있는 글자가 없습니다. 다른 글을 붙여넣어 주세요.</p>}
        <button type="submit">시작</button>
        <button type="button" onClick={onClose}>
          취소
        </button>
      </form>
    </dialog>
  )
}
