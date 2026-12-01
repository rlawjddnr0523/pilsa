/** 내장 글 하나. 메타데이터와 원문을 함께 가진다. */
export interface BuiltinText {
  readonly id: string
  readonly title: string
  readonly author: string
  /** 출처(판본) */
  readonly edition: string
  /** 저작권 만료 근거 */
  readonly copyrightBasis: string
  readonly language: 'ko'
  /** 원문. 줄바꿈과 문단 구분 없이 공백 한 칸으로 이어 붙인 상태다. */
  readonly source: string
}

/**
 * 내장 글 목록. 09번에서 글을 추가할 때는 아래 배열에 항목을 더한다.
 * 각 항목에는 id(영문 소문자와 하이픈, 겹치지 않게), 제목, 작가, 출처(판본), 저작권 만료 근거, 원문이 필요하다.
 * 원문은 현대 표기로 정리하고 키보드로 칠 수 있는 문자만 쓴다. 줄바꿈은 공백 한 칸으로 이어 붙여 쓴다.
 *
 * 아래 두 편은 09번이 끝나기 전까지 쓰는 임시 글이다.
 */
export const builtinTexts: readonly BuiltinText[] = [
  {
    id: 'seosi',
    title: '서시',
    author: '윤동주',
    edition: '『하늘과 바람과 별과 시』(1948) 수록, 앞 네 줄',
    copyrightBasis: '윤동주는 1945년에 세상을 떠나 사후 70년이 지났다',
    language: 'ko',
    source: '죽는 날까지 하늘을 우러러 한 점 부끄럼이 없기를, 잎새에 이는 바람에도 나는 괴로워했다.',
  },
  {
    id: 'jindallaekkot',
    title: '진달래꽃',
    author: '김소월',
    edition: '『진달래꽃』(1925) 수록, 첫 연',
    copyrightBasis: '김소월은 1934년에 세상을 떠나 사후 70년이 지났다',
    language: 'ko',
    source: '나 보기가 역겨워 가실 때에는 말없이 고이 보내 드리오리다.',
  },
]
