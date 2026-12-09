import './TouchActions.css'

/**
 * 손가락 화면(`pointer: coarse`)에서 키 안내 대신 보이는 버튼 줄. 단축키와 같은 동작을 부른다.
 * 치는 중에는 일시정지(Esc)와 처음부터, 결과 화면에서는 다음 글(Enter)과 처음부터 다시(Tab, Enter)다.
 * 글 목록 서랍이 연습 글을 덮고 있는 동안(`disabled`)은 눌러도 연습 글을 건드리지 않는다.
 */
export function TouchActions({
  actions,
  disabled,
}: {
  actions: readonly { readonly label: string; readonly onPress: () => void }[]
  disabled: boolean
}) {
  return (
    <div className="touch-actions">
      {actions.map(({ label, onPress }) => (
        <button key={label} type="button" disabled={disabled} onClick={onPress}>
          {label}
        </button>
      ))}
    </div>
  )
}
