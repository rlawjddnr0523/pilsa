# 코드 글에 Python 더하기

Status: 에이전트-준비

## Problem Statement

코드 따라치기는 C와 Java만 있다. 시연(코드 타자연습 간식 이벤트)에서 많은 사람이 쉽게 칠 수 있는 Python을 쓰고 싶다.

## Solution

코드 언어에 Python을 더한다. 코드 안에서 C / Java / Python을 고를 수 있고, 쉬운 내장 Python 글 2편이 나온다. 치는 규칙, 화면, 결과는 C·Java와 같다.

## Implementation Decisions

- **언어**: 언어 값 'python', 화면 이름 "Python". 코드 언어 선택에서 C, Java 다음에 온다. 처음 고르는 코드 언어는 그대로 C다.
- **문법 분석**: `@lezer/python`을 쓴다. 문자열(String, FormatString)은 자동 닫힘 대상이고, 문자열과 주석(Comment) 안에서는 자동 닫힘이 없다.
- **내장 글**: pilsa를 위해 새로 지은 Python 3편(장바구니 합계, 단어 수 세기, 간식 인사). 앞의 두 편은 25~30줄로 쉽게 짓고, 간식 인사는 코드를 처음 보는 사람도 칠 수 있게 10줄 이하로 짓는다. Python 글의 최소 줄 수는 5줄이고, 그 밖의 크기 한도, 문자, 들여쓰기 4칸 규칙은 C·Java와 같다. 주석은 `#` 1~5줄이다. 세 따옴표 문자열은 쓰지 않는다.
- **편수 규칙**: 내장 코드 글 편수는 언어마다 따로 정한다. C·Java는 10편, Python은 3편이다.
- **실행 검사**: CI에서 `python3`로 내장 Python 글을 실행해 오류 없이 끝나는지 확인한다.
- **무작위 선택, 친 글, 자주 틀린 글자**: C·Java처럼 Python도 따로 한다.

## Testing Decisions

- 내장 글 검사는 C·Java와 같은 검사(`testBuiltinCodeTexts`)를 쓰고, 편수와 주석 기호만 언어마다 다르게 한다.
- 자동 닫힘이 문자열·주석 안에서 꺼지는지는 문법 분석 단위 테스트로 고정한다.

## Out of Scope

- Python 글을 10편까지 채우기 (나중에 한다)
- C, Java, Python 외의 코드 언어
