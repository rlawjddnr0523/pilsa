import type { BuiltinText } from './builtin-texts'

const author = 'pilsa'
const edition = 'pilsa 창작 (2026)'
const copyrightBasis = 'pilsa를 위해 새로 지은 글이라 다른 저작권자가 없다'

/**
 * 내장 Java 글 목록. 글을 추가할 때는 아래 배열에 항목을 더한다.
 * 원문 하나는 public 클래스 하나를 가진, 컴파일되는 파일 하나다. 크기 한도는 code-text-limits.ts에 있다.
 * 영문, 숫자, 기호만 쓰고 들여쓰기는 공백 4칸이며, 파일 끝 줄바꿈은 넣지 않는다.
 * 역슬래시를 그대로 담으려고 String.raw로 적는다.
 */
export const builtinJavaTexts: readonly BuiltinText[] = [
  {
    id: 'java-bank-account',
    title: 'Bank Account',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`public class BankAccount {
    private final String owner;
    private long balance;

    public BankAccount(String owner, long opening) {
        this.owner = owner;
        this.balance = opening;
    }

    public void deposit(long amount) {
        if (amount <= 0) {
            throw new IllegalArgumentException("amount");
        }
        balance += amount;
    }

    public boolean withdraw(long amount) {
        // Refuse to let the balance drop below zero.
        if (amount <= 0 || amount > balance) {
            return false;
        }
        balance -= amount;
        return true;
    }

    @Override
    public String toString() {
        return owner + ": " + balance;
    }

    public static void main(String[] args) {
        BankAccount account = new BankAccount("Mina", 500);
        account.deposit(250);
        if (!account.withdraw(1000)) {
            System.out.println("not enough money");
        }
        account.withdraw(300);
        System.out.println(account);
    }
}`,
  },
  {
    id: 'java-linked-stack',
    title: 'Linked Stack',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`import java.util.NoSuchElementException;

public class LinkedStack<T> {
    private static final class Node<E> {
        private final E value;
        private final Node<E> below;

        private Node(E value, Node<E> below) {
            this.value = value;
            this.below = below;
        }
    }

    private Node<T> top;
    private int size;

    public void push(T value) {
        top = new Node<>(value, top);
        size++;
    }

    public T pop() {
        if (top == null) {
            throw new NoSuchElementException("empty stack");
        }
        T value = top.value;
        top = top.below;
        size--;
        return value;
    }

    public boolean isEmpty() {
        return size == 0;
    }

    public static void main(String[] args) {
        LinkedStack<String> words = new LinkedStack<>();
        for (String word : "one two three".split(" ")) {
            words.push(word);
        }
        // Items come out in reverse order.
        while (!words.isEmpty()) {
            System.out.println(words.pop());
        }
    }
}`,
  },
  {
    id: 'java-word-count',
    title: 'Word Count',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`import java.util.Map;
import java.util.TreeMap;

public class WordCount {
    static Map<String, Integer> count(String text) {
        Map<String, Integer> counts = new TreeMap<>();
        // Anything that is not a letter separates words.
        String lower = text.toLowerCase();
        for (String word : lower.split("[^a-z]+")) {
            if (word.isEmpty()) {
                continue;
            }
            counts.merge(word, 1, Integer::sum);
        }
        return counts;
    }

    static String mostCommon(Map<String, Integer> counts) {
        String best = "";
        int high = 0;
        for (var e : counts.entrySet()) {
            if (e.getValue() > high) {
                best = e.getKey();
                high = e.getValue();
            }
        }
        return best;
    }

    public static void main(String[] args) {
        String text = "The cat saw the dog. The dog ran!";
        Map<String, Integer> counts = count(text);
        counts.forEach((word, n) -> {
            System.out.printf("%-4s %d%n", word, n);
        });
        System.out.println("top: " + mostCommon(counts));
    }
}`,
  },
  {
    id: 'java-binary-search',
    title: 'Binary Search',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`import java.util.Arrays;

public class BinarySearch {
    static int search(int[] data, int target) {
        int low = 0;
        int high = data.length - 1;
        while (low <= high) {
            // The unsigned shift avoids overflow.
            int mid = (low + high) >>> 1;
            if (data[mid] < target) {
                low = mid + 1;
            } else if (data[mid] > target) {
                high = mid - 1;
            } else {
                return mid;
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        int[] data = {42, 7, 19, 3, 88, 54, 23};
        Arrays.sort(data);
        System.out.println(Arrays.toString(data));

        int[] targets = {23, 88, 5};
        for (int target : targets) {
            int index = search(data, target);
            if (index >= 0) {
                System.out.println(target + " at " + index);
            } else {
                System.out.println(target + " missing");
            }
        }
    }
}`,
  },
  {
    id: 'java-shape-area',
    title: 'Shape Area',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`import java.util.List;

public class ShapeArea {
    interface Shape {
        double area();

        default String describe() {
            String name = getClass().getSimpleName();
            return String.format("%s %.2f", name, area());
        }
    }

    record Circle(double radius) implements Shape {
        public double area() {
            return Math.PI * radius * radius;
        }
    }

    record Rect(double w, double h) implements Shape {
        public double area() {
            return w * h;
        }
    }

    record Triangle(double b, double h) implements Shape {
        public double area() {
            return b * h / 2.0;
        }
    }

    public static void main(String[] args) {
        List<Shape> shapes = List.of(
            new Circle(1.5),
            new Rect(3.0, 4.0),
            new Triangle(6.0, 2.5)
        );
        double total = 0.0;
        for (Shape shape : shapes) {
            // Each record answers in its own way.
            System.out.println(shape.describe());
            total += shape.area();
        }
        System.out.printf("total %.2f%n", total);
    }
}`,
  },
  {
    id: 'java-traffic-light',
    title: 'Traffic Light',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`public class TrafficLight {
    enum Color {
        RED(30), GREEN(25), YELLOW(5);

        final int seconds;

        Color(int seconds) {
            this.seconds = seconds;
        }

        Color next() {
            return switch (this) {
                case RED -> GREEN;
                case GREEN -> YELLOW;
                case YELLOW -> RED;
            };
        }
    }

    static Color after(Color start, int elapsed) {
        Color color = start;
        int left = elapsed;
        // Skip whole phases until the time runs out.
        while (left >= color.seconds) {
            left -= color.seconds;
            color = color.next();
        }
        return color;
    }

    public static void main(String[] args) {
        Color color = Color.RED;
        for (int i = 0; i < 6; i++) {
            System.out.println(color + " " + color.seconds);
            color = color.next();
        }
        int[] checks = {10, 45, 59, 200};
        for (int t : checks) {
            Color end = after(Color.RED, t);
            System.out.println(t + "s: " + end);
        }
    }
}`,
  },
  {
    id: 'java-matrix-multiply',
    title: 'Matrix Multiply',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`import java.util.Arrays;

public class MatrixMultiply {
    static int[][] multiply(int[][] a, int[][] b) {
        int rows = a.length;
        int cols = b[0].length;
        int[][] out = new int[rows][cols];
        for (int i = 0; i < rows; i++) {
            for (int j = 0; j < cols; j++) {
                for (int k = 0; k < b.length; k++) {
                    out[i][j] += a[i][k] * b[k][j];
                }
            }
        }
        return out;
    }

    static int[][] transpose(int[][] m) {
        int[][] out = new int[m[0].length][m.length];
        for (int i = 0; i < m.length; i++) {
            for (int j = 0; j < m[i].length; j++) {
                out[j][i] = m[i][j];
            }
        }
        return out;
    }

    static void print(int[][] m) {
        for (int[] row : m) {
            System.out.println(Arrays.toString(row));
        }
    }

    public static void main(String[] args) {
        int[][] a = {{1, 2, 3}, {4, 5, 6}};
        // A 2x3 matrix times its 3x2 transpose.
        int[][] b = transpose(a);
        print(b);
        print(multiply(a, b));
    }
}`,
  },
  {
    id: 'java-task-queue',
    title: 'Task Queue',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`import java.util.Comparator;
import java.util.PriorityQueue;
import java.util.Queue;

public class TaskQueue {
    record Task(String title, int priority, int order) {
    }

    private static final Comparator<Task> URGENT_FIRST =
        Comparator.comparingInt(Task::priority)
            .reversed()
            .thenComparingInt(Task::order);

    private final Queue<Task> queue =
        new PriorityQueue<>(URGENT_FIRST);
    private int added;

    void add(String title, int priority) {
        // The order number keeps equal priorities fair.
        queue.add(new Task(title, priority, added++));
    }

    void runAll() {
        while (!queue.isEmpty()) {
            Task task = queue.poll();
            System.out.println(
                "[" + task.priority() + "] " + task.title()
            );
        }
    }

    public static void main(String[] args) {
        TaskQueue tasks = new TaskQueue();
        tasks.add("water plants", 1);
        tasks.add("fix the leak", 5);
        tasks.add("send report", 3);
        tasks.add("pay rent", 5);
        tasks.runAll();
    }
}`,
  },
  {
    id: 'java-score-report',
    title: 'Score Report',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

public class ScoreReport {
    record Score(String name, String team, int points) {
    }

    static Map<String, Integer> byTeam(List<Score> scores) {
        return scores.stream()
            .collect(Collectors.groupingBy(
                Score::team,
                TreeMap::new,
                Collectors.summingInt(Score::points)
            ));
    }

    static List<String> passed(List<Score> all, int bar) {
        return all.stream()
            .filter(s -> s.points() >= bar)
            .map(Score::name)
            .sorted()
            .toList();
    }

    public static void main(String[] args) {
        List<Score> scores = List.of(
            new Score("Ara", "blue", 82),
            new Score("Bo", "red", 67),
            new Score("Chan", "blue", 74),
            new Score("Dami", "red", 91)
        );
        // A TreeMap prints the teams in name order.
        System.out.println(byTeam(scores));
        System.out.println(passed(scores, 70));
        double mean = scores.stream()
            .mapToInt(Score::points)
            .average()
            .orElse(0.0);
        System.out.printf("mean %.1f%n", mean);
    }
}`,
  },
  {
    id: 'java-number-range',
    title: 'Number Range',
    author,
    edition,
    copyrightBasis,
    language: 'java',
    source: String.raw`import java.util.Iterator;
import java.util.NoSuchElementException;

public class NumberRange implements Iterable<Integer> {
    private final int start;
    private final int end;
    private final int step;

    public NumberRange(int start, int end, int step) {
        if (step <= 0) {
            throw new IllegalArgumentException("bad step");
        }
        this.start = start;
        this.end = end;
        this.step = step;
    }

    @Override
    public Iterator<Integer> iterator() {
        return new Iterator<>() {
            private int current = start;

            @Override
            public boolean hasNext() {
                return current < end;
            }

            @Override
            public Integer next() {
                if (!hasNext()) {
                    throw new NoSuchElementException();
                }
                int value = current;
                current += step;
                return value;
            }
        };
    }

    public static void main(String[] args) {
        int sum = 0;
        // The end value itself is never produced.
        for (int n : new NumberRange(2, 20, 3)) {
            System.out.print(n + " ");
            sum += n;
        }
        System.out.println("= " + sum);
    }
}`,
  },
]
