import type { BuiltinText } from './builtin-texts'

const author = 'pilsa'
const edition = 'pilsa 창작 (2026)'
const copyrightBasis = 'pilsa를 위해 새로 지은 글이라 다른 저작권자가 없다'

/**
 * 내장 Python 글 목록. 글을 추가할 때는 아래 배열에 항목을 더한다.
 * 원문 하나는 실행되는 파일 하나다. 크기 한도는 code-text-limits.ts에 있다.
 * 영문, 숫자, 기호만 쓰고 들여쓰기는 공백 4칸이며, 파일 끝 줄바꿈은 넣지 않는다.
 * 세 따옴표 문자열은 쓰지 않는다.
 */
export const builtinPythonTexts: readonly BuiltinText[] = [
  {
    id: 'python-snack-time',
    title: 'Snack Time',
    author,
    edition,
    copyrightBasis,
    language: 'python',
    source: String.raw`# Say hi and pick a snack.
name = "pilsa"
snacks = ["cookie", "candy", "chips"]

print("Hello,", name)
for snack in snacks:
    print("I like", snack)`,
  },
  {
    id: 'python-shopping-cart',
    title: 'Shopping Cart',
    author,
    edition,
    copyrightBasis,
    language: 'python',
    source: String.raw`# A tiny shopping cart for the snack table.
cart = [
    ("cookie", 1500, 2),
    ("juice", 2000, 1),
    ("chips", 1800, 3),
]


def line_total(price, count):
    return price * count


def cart_total(items):
    total = 0
    for name, price, count in items:
        total += line_total(price, count)
    return total


total = cart_total(cart)
print("items:", len(cart))
print("total:", total)

# Big orders get a small discount.
if total >= 10000:
    total = total - 1000
    print("discount applied!")
print("pay:", total)`,
  },
  {
    id: 'python-word-count',
    title: 'Word Count',
    author,
    edition,
    copyrightBasis,
    language: 'python',
    source: String.raw`# Count how often each word shows up in a sentence.
text = "the cat sat on the mat and the cat slept"


def count_words(sentence):
    counts = {}
    for word in sentence.split():
        if word in counts:
            counts[word] += 1
        else:
            counts[word] = 1
    return counts


def most_common(counts):
    best_word = ""
    best_count = 0
    for word, count in counts.items():
        if count > best_count:
            best_word = word
            best_count = count
    return best_word, best_count


counts = count_words(text)
for word in sorted(counts):
    print(f"{word}: {counts[word]}")

word, count = most_common(counts)
print(f"most common: {word} ({count} times)")`,
  },
]
