import type { BuiltinText } from './builtin-texts'
import type { Language } from './language'

/** 고른 언어의 내장 글만 남긴다. 순서는 그대로다. */
export function textsIn(texts: readonly BuiltinText[], language: Language): readonly BuiltinText[] {
  return texts.filter((text) => text.language === language)
}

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

/** 고른 언어 안에서 무작위로 고른다. 친 글을 빼는 일도, 모두 쳤는지도 그 언어의 글만 본다. */
export function pickRandomTextIn(
  texts: readonly BuiltinText[],
  language: Language,
  playedIds: ReadonlySet<string>,
  random: () => number,
): BuiltinText {
  return pickRandomText(textsIn(texts, language), playedIds, random)
}
