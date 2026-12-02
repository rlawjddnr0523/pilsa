# 필사

긴 글을 원문 위에 바로 치며 한글(이후 영어, 코드) 타자 속도와 정확도를 기르는 도구.

## 글

**원문**:
사용자가 따라 칠 글. 줄바꿈과 문단 구분은 공백 한 칸으로 이어 붙인 상태를 말한다.
_Code_: source
_Avoid_: 지문, 예문, 텍스트

**내장 글**:
앱에 함께 들어 있는 원문. pilsa를 위해 새로 지은 글이다.
_Code_: BuiltinText, builtinTexts
_Avoid_: 기본 글, 샘플

**붙여넣은 글**:
사용자가 붙여넣어 정규화를 거친 일회성 원문. 목록에 남지 않는다.
_Avoid_: 사용자 글, 커스텀 글

**언어**:
원문이 쓰인 언어. MVP에서는 한국어뿐이다.
_Code_: Language, DEFAULT_LANGUAGE (따로 정하지 않은 원문의 언어)

**친 글**:
이번 세션에 한 글자라도 입력을 시작한 내장 글. 무작위 선택에서 빠진다.
_Code_: playedIds
_Avoid_: 읽은 글, 본 글

**정규화**:
붙여넣은 글에서 키보드로 치기 어려운 문자를 칠 수 있는 문자로 바꾸거나 없애는 일.
_Code_: normalize

## 치기

**판**:
원문 하나를 처음부터 끝까지(또는 그만둘 때까지) 치는 한 번의 시도.
_Code_: attempt (AttemptState, startAttempt, applyInput)
_Avoid_: 게임, 라운드, 테스트

**세션**:
페이지를 연 뒤 새로고침하거나 닫기 전까지의 기간. 여러 판을 담는다.
_Code_: Session

**조합 중 글자**:
OS 입력기가 아직 확정하지 않은 한글 음절. 원문 자리에 밑줄로 그려진다.
_Code_: composingText, 입력 이벤트 'compose'
_Avoid_: 미완성 글자, 입력 중 글자

**확정**:
조합 중 글자가 더 이상 바뀌지 않는 글자가 되는 순간. 확정된 글자는 맞음 또는 틀림으로 판정된다.
_Code_: confirm (입력 이벤트 'confirm')
_Avoid_: 커밋, 완성

**도깨비불**:
다음 글자의 초성이 앞 글자의 받침으로 붙어 보이는 조합 상태(예: '하나'를 치는 중의 '한'). 오타가 아니다.

**중립**:
조합 중 글자가 아직 목표 글자로 이어질 수 있는 상태. 이어질 수 없으면 확정 전이라도 틀림으로 표시한다(오타는 확정된 뒤의 일이다).
_Code_: composingStatus 'neutral' (이어질 수 없으면 'incorrect')

**오타**:
확정된 글자가 원문 글자와 다른 것.
_Code_: 글자 상태 'incorrect'
_Avoid_: 에러, 실수

**고친 오타**:
오타를 낸 뒤 지운 글자. 최종 결과가 맞아도 따로 센다.
_Code_: fixedTypoCount

**실제로 친 글자**:
원문 한 자리에 확정된 글자. 틀린 글자 위에 작게 그려진다.
_Code_: typed

**지우기**:
조합 중이 아닐 때 직전에 확정된 글자 하나를 지우는 일.
_Code_: 입력 이벤트 'delete'

**단어 지우기**:
조합 중이 아닐 때 원문의 직전 공백 이후를 지우는 일. 커서 바로 앞이 공백이면 그 공백과 앞 단어를 함께 지운다.
_Code_: 입력 이벤트 'deleteWord'

**한/영 불일치**:
목표 글자와 입력된 글자의 문자 체계(한글/라틴)가 다른 것.
_Code_: scriptMismatch (판 상태), isScriptMismatch

**타이머**:
판의 실제로 친 시간을 재는 것. 첫 유효 입력에서 시작하고, 일시정지 동안 멈춘다.
_Code_: TimerState

**일시정지**:
타이머가 멈춘 판 상태. 무입력, Esc, 포커스 잃음 모두 같은 일시정지다.
_Code_: pause, Pause, PauseReason ('idle' | 'menu' | 'blur')
_Avoid_: 대기, 멈춤

## 측정

**타수**:
두벌식 기준으로 맞게 친 글자를 이루는 키 입력 수의 분당 값. Shift는 세지 않는다.
_Code_: keystrokesPerMinute
_Avoid_: 타속, CPM

**실제로 친 시간**:
판의 경과 시간에서 일시정지 시간을 뺀 것.
_Code_: typingMs

**정확도**:
친 글자 가운데 최종적으로 맞은 글자의 비율.
_Code_: accuracy

**결과**:
판 하나가 끝나거나 중단됐을 때 만들어지는 측정값 묶음.
_Code_: AttemptResult, resultOf, ResultContext (결과를 만들 때 판 밖에서 받는 값). 글 ID는 textId, 언어는 language
_Avoid_: 기록, 점수

**부분 결과**:
완주하지 않고 그만둔 판의 결과.
_Code_: AttemptResult.completed === false

**자주 틀린 자모**:
이번 세션 결과들의 오타 쌍을 목표 자모별로 센 것.
_Code_: frequentJamo, JamoCount

**저장 계층**:
결과를 세션 밖에 보관하는 곳. MVP에서는 인터페이스만 있다.
_Code_: ResultStore

**오타 쌍**:
오타 하나에서 나온 (목표 자모, 실제 자모) 쌍. 초성·중성·종성 자리별로 견주어 틀린 자리마다 하나씩 나오고, 빈 자리는 없음으로 적는다. 지운 오타의 쌍도 남는다. 자주 틀린 자모를 집계하는 단위다.
_Code_: TypoPair (expectedJamo, typedJamo), typoPairs
