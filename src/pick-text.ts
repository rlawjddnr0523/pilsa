import type { BuiltinText } from './builtin-texts'

/**
 * 내장 글 중 하나를 무작위로 고른다. 이번 세션에 이미 친 글은 빼고, 모두 쳤으면 전체에서 고른다.
 * random은 [0, 1) 난수를 돌려주는 함수다.
 */
export function pickRandomText(
  texts: readonly BuiltinText[],
  playedIds: ReadonlySet<string>,
  random: () => number,
): BuiltinText {
  if (texts.length === 0) throw new Error('고를 글이 없다')
  const unplayed = texts.filter((text) => !playedIds.has(text.id))
  const candidates = unplayed.length > 0 ? unplayed : texts
  return candidates[Math.floor(random() * candidates.length)]!
}
