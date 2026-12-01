import './app.css'
import { placeholderSource } from './placeholder-source'
import { joinLines } from './reflow'
import { Practice } from './Practice'

export function App() {
  return (
    <main>
      <Practice source={joinLines(placeholderSource)} />
    </main>
  )
}
