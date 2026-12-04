import type { BuiltinText } from './builtin-texts'

const author = 'pilsa'
const edition = 'pilsa 창작 (2026)'
const copyrightBasis = 'pilsa를 위해 새로 지은 글이라 다른 저작권자가 없다'

/**
 * 내장 C 글 목록. 글을 추가할 때는 아래 배열에 항목을 더한다.
 * 원문 하나는 컴파일되는 파일 하나다. 크기 한도는 code-text-limits.ts에 있다.
 * 영문, 숫자, 기호만 쓰고 들여쓰기는 공백 4칸이며, 파일 끝 줄바꿈은 넣지 않는다.
 * 역슬래시를 그대로 담으려고 String.raw로 적는다.
 */
export const builtinCTexts: readonly BuiltinText[] = [
  {
    id: 'c-ring-buffer',
    title: 'Ring Buffer',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <stdbool.h>
#include <stdio.h>

#define CAPACITY 4

struct ring {
    int items[CAPACITY];
    int head;
    int count;
};

static bool push(struct ring *r, int value)
{
    if (r->count == CAPACITY) {
        return false;
    }
    // The tail wraps around to the front of the array.
    int tail = (r->head + r->count) % CAPACITY;
    r->items[tail] = value;
    r->count++;
    return true;
}

static bool pop(struct ring *r, int *out)
{
    if (r->count == 0) {
        return false;
    }
    *out = r->items[r->head];
    r->head = (r->head + 1) % CAPACITY;
    r->count--;
    return true;
}

int main(void)
{
    struct ring r = {{0}, 0, 0};
    int value = 0;

    for (int i = 1; i <= 6; i++) {
        if (!push(&r, i * 10)) {
            printf("full, dropped %d\n", i * 10);
        }
    }
    while (pop(&r, &value)) {
        printf("%d\n", value);
    }
    return 0;
}`,
  },
  {
    id: 'c-linked-list',
    title: 'Linked List',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <stdio.h>
#include <stdlib.h>

struct node {
    int value;
    struct node *next;
};

static struct node *prepend(struct node *head, int value)
{
    struct node *n = malloc(sizeof *n);
    if (n == NULL) {
        exit(EXIT_FAILURE);
    }
    n->value = value;
    n->next = head;
    return n;
}

// Reverse the list in place by flipping each link.
static struct node *reverse(struct node *head)
{
    struct node *prev = NULL;
    while (head != NULL) {
        struct node *next = head->next;
        head->next = prev;
        prev = head;
        head = next;
    }
    return prev;
}

int main(void)
{
    struct node *list = NULL;
    for (int i = 5; i > 0; i--) {
        list = prepend(list, i);
    }
    list = reverse(list);

    while (list != NULL) {
        struct node *next = list->next;
        printf("%d ", list->value);
        free(list);
        list = next;
    }
    printf("\n");
    return 0;
}`,
  },
  {
    id: 'c-binary-search',
    title: 'Binary Search',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <stdio.h>
#include <stdlib.h>

static int compare(const void *a, const void *b)
{
    int x = *(const int *)a;
    int y = *(const int *)b;
    return (x > y) - (x < y);
}

static int find(const int *data, int size, int target)
{
    int low = 0;
    int high = size - 1;

    while (low <= high) {
        // Written this way so low + high cannot overflow.
        int mid = low + (high - low) / 2;
        if (data[mid] == target) {
            return mid;
        } else if (data[mid] < target) {
            low = mid + 1;
        } else {
            high = mid - 1;
        }
    }
    return -1;
}

int main(void)
{
    int data[] = {42, 7, 19, 3, 88, 61, 25};
    int size = sizeof data / sizeof data[0];

    qsort(data, size, sizeof data[0], compare);

    int targets[] = {19, 50, 88};
    for (int i = 0; i < 3; i++) {
        int at = find(data, size, targets[i]);
        if (at < 0) {
            printf("%d is missing\n", targets[i]);
        } else {
            printf("%d is at index %d\n", targets[i], at);
        }
    }
    return 0;
}`,
  },
  {
    id: 'c-bracket-checker',
    title: 'Bracket Checker',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <stdbool.h>
#include <stdio.h>

#define LIMIT 64

static char opener_of(char c)
{
    switch (c) {
    case ')':
        return '(';
    case ']':
        return '[';
    case '}':
        return '{';
    default:
        return '\0';
    }
}

// Every closer must match the latest unmatched opener.
static bool balanced(const char *text)
{
    char stack[LIMIT];
    int top = 0;

    for (const char *p = text; *p != '\0'; p++) {
        if (*p == '(' || *p == '[' || *p == '{') {
            if (top == LIMIT) {
                return false;
            }
            stack[top++] = *p;
        } else if (opener_of(*p) != '\0') {
            if (top == 0 || stack[--top] != opener_of(*p)) {
                return false;
            }
        }
    }
    return top == 0;
}

int main(void)
{
    const char *samples[] = {"a[i] = f(x);", "{(])}", "(("};

    for (int i = 0; i < 3; i++) {
        bool ok = balanced(samples[i]);
        printf("%s: %s\n", samples[i], ok ? "ok" : "bad");
    }
    return 0;
}`,
  },
  {
    id: 'c-word-counter',
    title: 'Word Counter',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <ctype.h>
#include <stdio.h>

struct stats {
    int lines;
    int words;
    int letters;
};

static struct stats measure(const char *text)
{
    struct stats s = {0, 0, 0};
    int inside = 0;

    for (; *text != '\0'; text++) {
        unsigned char c = (unsigned char)*text;
        if (c == '\n') {
            s.lines++;
        }
        if (isspace(c)) {
            inside = 0;
            continue;
        }
        if (isalpha(c)) {
            s.letters++;
        }
        // A word starts where white space ends.
        if (!inside) {
            s.words++;
            inside = 1;
        }
    }
    return s;
}

int main(void)
{
    const char *poem =
        "the rain falls\n"
        "on 2 quiet roofs\n"
        "and then it stops\n";
    struct stats s = measure(poem);

    printf("lines:   %d\n", s.lines);
    printf("words:   %d\n", s.words);
    printf("letters: %d\n", s.letters);
    return 0;
}`,
  },
  {
    id: 'c-prime-sieve',
    title: 'Prime Sieve',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <stdbool.h>
#include <stdio.h>
#include <string.h>

#define MAX 200

/* Sieve of Eratosthenes: cross out every multiple. */
static void sieve(bool *composite, int limit)
{
    memset(composite, 0, (limit + 1) * sizeof composite[0]);

    for (int p = 2; p * p <= limit; p++) {
        if (composite[p]) {
            continue;
        }
        for (int m = p * p; m <= limit; m += p) {
            composite[m] = true;
        }
    }
}

int main(void)
{
    bool composite[MAX + 1];
    int found = 0;

    sieve(composite, MAX);

    for (int n = 2; n <= MAX; n++) {
        if (!composite[n]) {
            found++;
            printf("%4d", n);
            if (found % 10 == 0) {
                printf("\n");
            }
        }
    }
    printf("\n%d primes up to %d\n", found, MAX);
    return 0;
}`,
  },
  {
    id: 'c-matrix-product',
    title: 'Matrix Product',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <stdio.h>

#define N 3

typedef struct {
    long cell[N][N];
} matrix;

static matrix multiply(const matrix *a, const matrix *b)
{
    matrix out = {{{0}}};

    for (int row = 0; row < N; row++) {
        for (int col = 0; col < N; col++) {
            for (int k = 0; k < N; k++) {
                out.cell[row][col] +=
                    a->cell[row][k] * b->cell[k][col];
            }
        }
    }
    return out;
}

static void show(const matrix *m)
{
    for (int row = 0; row < N; row++) {
        for (int col = 0; col < N; col++) {
            printf("%6ld", m->cell[row][col]);
        }
        putchar('\n');
    }
}

int main(void)
{
    matrix base = {{{1, 1, 0}, {0, 1, 1}, {0, 0, 1}}};
    matrix power = {{{1, 0, 0}, {0, 1, 0}, {0, 0, 1}}};

    // Raise the base matrix to the fifth power.
    for (int i = 0; i < 5; i++) {
        power = multiply(&power, &base);
    }
    show(&power);
    return 0;
}`,
  },
  {
    id: 'c-permission-bits',
    title: 'Permission Bits',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <stdio.h>

enum permission {
    PERM_READ = 1 << 0,
    PERM_WRITE = 1 << 1,
    PERM_EXEC = 1 << 2,
};

static unsigned grant(unsigned mode, unsigned flag)
{
    return mode | flag;
}

static unsigned revoke(unsigned mode, unsigned flag)
{
    return mode & ~flag;
}

// Format the flags the way "ls -l" prints them.
static void describe(unsigned mode, char out[4])
{
    out[0] = (mode & PERM_READ) ? 'r' : '-';
    out[1] = (mode & PERM_WRITE) ? 'w' : '-';
    out[2] = (mode & PERM_EXEC) ? 'x' : '-';
    out[3] = '\0';
}

int main(void)
{
    char text[4];
    unsigned mode = 0;

    mode = grant(mode, PERM_READ);
    mode = grant(mode, PERM_WRITE | PERM_EXEC);
    describe(mode, text);
    printf("%u %s\n", mode, text);

    mode = revoke(mode, PERM_WRITE);
    mode ^= PERM_EXEC;
    describe(mode, text);
    printf("%u %s\n", mode, text);
    return 0;
}`,
  },
  {
    id: 'c-caesar-cipher',
    title: 'Caesar Cipher',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <ctype.h>
#include <stdio.h>
#include <string.h>

static char rotate(char c, int shift)
{
    if (islower((unsigned char)c)) {
        return (char)('a' + (c - 'a' + shift) % 26);
    }
    if (isupper((unsigned char)c)) {
        return (char)('A' + (c - 'A' + shift) % 26);
    }
    return c;
}

static void encode(char *text, int shift)
{
    // Keep the shift in the range 0 to 25.
    shift = ((shift % 26) + 26) % 26;

    size_t length = strlen(text);
    for (size_t i = 0; i < length; i++) {
        text[i] = rotate(text[i], shift);
    }
}

int main(void)
{
    char message[] = "Meet me at the Old Mill, 9 PM!";
    int key = 11;

    printf("plain:  %s\n", message);
    encode(message, key);
    printf("secret: %s\n", message);
    encode(message, -key);
    printf("back:   %s\n", message);
    return 0;
}`,
  },
  {
    id: 'c-score-report',
    title: 'Score Report',
    author,
    edition,
    copyrightBasis,
    language: 'c',
    source: String.raw`#include <stdio.h>

struct student {
    const char *name;
    int score;
};

static char grade(int score)
{
    if (score >= 90) {
        return 'A';
    } else if (score >= 80) {
        return 'B';
    } else if (score >= 70) {
        return 'C';
    }
    return 'F';
}

int main(void)
{
    const struct student class[] = {
        {"Ada", 93},
        {"Ben", 78},
        {"Cleo", 85},
        {"Dan", 64},
    };
    int count = sizeof class / sizeof class[0];
    int total = 0;
    const struct student *best = &class[0];

    for (int i = 0; i < count; i++) {
        const struct student *s = &class[i];
        total += s->score;
        if (s->score > best->score) {
            best = s;
        }
        printf("%-5s %3d %c\n", s->name, s->score,
            grade(s->score));
    }

    // Cast before dividing to keep the fraction.
    printf("average: %.1f\n", (double)total / count);
    printf("top: %s\n", best->name);
    return 0;
}`,
  },
]
