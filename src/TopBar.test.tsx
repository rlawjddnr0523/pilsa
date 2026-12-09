import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import { TopBar } from './TopBar'

afterEach(cleanup)

test('글 목록 버튼은 글자가 숨겨져 아이콘만 남아도 접근성 이름이 "글 목록"이다', () => {
  render(<TopBar title="서시" language="ko" listOpen={false} onToggleList={() => {}} />)

  const button = screen.getByRole('button', { name: '글 목록' })
  // 글자(.top-bar-button-text)가 보이지 않을 때도 이름이 남도록 글자와 별개로 이름을 단다.
  expect(button.getAttribute('aria-label')).toBe('글 목록')
})
