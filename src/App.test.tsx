import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import { App } from './App'

test('앱이 본문 영역을 그린다', () => {
  render(<App />)

  expect(screen.getByRole('main')).toBeDefined()
})
