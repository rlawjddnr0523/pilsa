import './theme.css'
import './app.css'
import { placeholderSource } from './placeholder-source'
import { Practice } from './Practice'

export function App() {
  return (
    <main>
      <Practice source={placeholderSource} />
    </main>
  )
}
