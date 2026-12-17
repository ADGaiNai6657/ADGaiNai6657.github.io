---
title: "Java 排序实验：从 20 万到 500 万个整数"
description: "用同一批随机整数对比快速、归并、插入和冒泡排序，附实测截图、完整 Java 源码和复现命令。"
publishedAt: "2026-12-17"
category: computer-science
tags: ["排序算法", "数据结构", "Java"]
---

500 万个随机整数交给四种排序算法，快速排序用了 302 毫秒，归并排序用了 367 毫秒，插入排序用了约 18 分 27 秒，冒泡排序用了约 7 小时 14 分 52 秒。四种实现都得到了与 `Arrays.sort` 一致的结果。数据量从 20 万增加到 500 万时，各算法的耗时增幅相差很大。

## 实验设计

程序使用 Java 21，先运行 20 万档，再运行 500 万档。启动时取一次 `System.currentTimeMillis()` 作为种子，每档重新用该种子初始化 `Random`，用 `nextInt()` 生成覆盖整个有符号 `int` 范围的随机数。因此，20 万档的数据恰好是 500 万档的前缀。本次实测种子为 `1797426267025`，两个原始数据文件的文件头均记录了该种子和各自的数据量。

每档生成一份原始数组，将它保存为 `Dataet/random-ints-<数量>.bin`。程序用 `Arrays.sort` 对原数组的一个副本排序，作为参考答案。每种算法开始前，程序都把原数组复制到同一块工作数组中，所以四种算法处理的是相同的值和初始顺序。

`System.nanoTime()` 只包住排序调用。生成数据、写文件、复制输入、计算参考答案，以及排序后的 `Arrays.equals` 逐元素校验均在计时之外。归并排序在自己的方法中分配辅助数组，这笔开销计入归并排序的耗时。

## 四种实现

| 算法 | 本实验的实现 | 平均时间复杂度 | 最坏时间复杂度 | 辅助空间 | 稳定性 |
| --- | --- | --- | --- | --- | --- |
| 快速排序 | 取中间位置的值作基准，双向扫描分区，递归处理较小一侧，循环处理另一侧 | $O(n\log n)$ | $O(n^2)$ | $O(\log n)$ 递归栈 | 不稳定 |
| 归并排序 | 递归划分左闭右开区间，复用一个辅助数组，合并时相等元素优先取左侧 | $O(n\log n)$ | $O(n\log n)$ | $O(n)$ | 稳定 |
| 插入排序 | 将当前元素插入前方有序区间，大于它的元素依次右移 | $O(n^2)$ | $O(n^2)$ | $O(1)$ | 稳定 |
| 冒泡排序 | 交换逆序的相邻元素，一轮无交换时提前结束 | $O(n^2)$ | $O(n^2)$ | $O(1)$ | 稳定 |

辅助空间只计各排序实现自身的额外开销。快速排序只递归进入较小一侧，因此即使分区不均衡，递归栈也能保持对数级。归并排序发现两个已排序区间的边界有序时，会跳过本次归并。

## 实验结果

下表来自同一次 IntelliJ IDEA 运行，单位为毫秒。两档数据的八次排序均通过校验，进程退出码为 0。

| 排序算法 | 200,000 个（ms） | 5,000,000 个（ms） | 耗时变为原来的 | 两档校验 |
| --- | ---: | ---: | ---: | --- |
| 快速排序 | 13.416 | 301.921 | 22.50 倍 | 通过 |
| 归并排序 | 15.806 | 367.310 | 23.24 倍 | 通过 |
| 插入排序 | 2,002.590 | 1,106,528.635 | 552.55 倍 | 通过 |
| 冒泡排序 | 28,910.744 | 26,092,000.880 | 902.50 倍 | 通过 |

![IntelliJ IDEA 控制台显示 20 万和 500 万两档的四种排序耗时、校验全部通过及退出码 0](/images/blog/java-sorting-experiment-idea.png)

[查看原尺寸实验截图](/images/blog/java-sorting-experiment-idea.png)

输入扩大 25 倍后，快速和归并排序的耗时仍在亚秒级，插入和冒泡排序则分别进入分钟级和小时级。在随机数据上，插入排序需要为逆序元素不断腾出位置，冒泡排序则需要多轮扫描和相邻交换。两者的平均时间复杂度同为 $O(n^2)$，本次 500 万档的冒泡耗时仍约为插入排序的 23.58 倍。

每种算法在每档只计时一次，执行顺序固定为快速、归并、插入、冒泡。本次倍率也包含具体输入、JVM 运行状态和系统负载带来的波动。逐元素校验确认了这两档输出与参考数组相同，稳定性则来自代码对相等元素的处理规则。

## 编译和运行

在项目根目录使用 JDK 21 编译。下面的命令先单跑 20 万档，便于检查四个实现和输出。

```bash
javac --release 21 -encoding UTF-8 -d out Dataet/Dataset.java src/Main.java src/*/*.java
java -Xmx512m -cp out Main 200000
```

运行 `java -Xmx512m -cp out Main` 会依次执行 20 万和 500 万两档。程序会为每次启动生成新种子，想用本次实验的输入复现，可将 `Main.java` 中的种子设为 `1797426267025L`。在 IntelliJ IDEA 中可使用 JDK 21 从项目根目录运行 `Main`。

## 完整代码

### `src/Main.java`

```java title="src/Main.java"
import bubblesort.BubbleSort;
import dataet.Dataset;
import insertionsort.InsertionSort;
import mergesort.MergeSort;
import quicksort.QuickSort;

import java.io.IOException;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.Locale;
import java.util.function.Consumer;

public class Main {
    private static final int[] DEFAULT_COUNTS = {200_000, 5_000_000};

    private record Sorter(String name, Consumer<int[]> sort) {}

    /** 用同一份数据测量各算法的耗时，并在计时完成后校验结果。 */
    public static void main(String[] args) throws IOException {
        if (args.length > 1) {
            throw new IllegalArgumentException("用法：java Main [数据量]，数据量须为正整数");
        }

        int[] counts = args.length == 0 ? DEFAULT_COUNTS : new int[]{Integer.parseInt(args[0])};
        long seed = System.currentTimeMillis();
        Sorter[] sorters = {
            new Sorter("快速排序", QuickSort::sort),
            new Sorter("归并排序", MergeSort::sort),
            new Sorter("插入排序", InsertionSort::sort),
            new Sorter("冒泡排序", BubbleSort::sort),
        };
        for (int count : counts) {
            runDataset(count, seed, sorters);
        }
    }

    private static void runDataset(int count, long seed, Sorter[] sorters) throws IOException {
        if (count <= 0) {
            throw new IllegalArgumentException("数据量须为正整数");
        }
        int[] original = Dataset.generate(count, seed);
        Path datasetPath = Path.of("Dataet", "random-ints-" + count + ".bin");
        Dataset.save(datasetPath, seed, original);
        System.out.printf("原始数据量：%d 个整数%n时间种子：%d%n原始数据：%s%n%n", count, seed, datasetPath);
        benchmark(original, sorters);
        System.out.println();
    }

    private static void benchmark(int[] original, Sorter[] sorters) {
        String[] names = Arrays.stream(sorters).map(Sorter::name).toArray(String[]::new);
        System.out.println("排序顺序：" + String.join(" → ", names));

        int[] expected = original.clone();
        Arrays.sort(expected);

        int[] input = new int[original.length];
        double[] elapsedMilliseconds = new double[sorters.length];
        for (int i = 0; i < sorters.length; i++) {
            Sorter sorter = sorters[i];
            System.arraycopy(original, 0, input, 0, original.length);
            System.out.printf("开始%s，数据量：%d%n", sorter.name(), input.length);
            long start = System.nanoTime();
            sorter.sort().accept(input);
            elapsedMilliseconds[i] = (System.nanoTime() - start) / 1_000_000.0;

            if (!Arrays.equals(input, expected)) {
                throw new IllegalStateException(sorter.name() + "的结果与参考排序不一致");
            }
            System.out.printf(Locale.ROOT, "%s完成，耗时 %.3f ms，校验通过%n",
                    sorter.name(), elapsedMilliseconds[i]);
        }

        System.out.println();
        System.out.println("| 排序方法 | 数据量 | 排序时间（ms） | 校验结果 |");
        System.out.println("| --- | ---: | ---: | --- |");
        for (int i = 0; i < sorters.length; i++) {
            System.out.printf(Locale.ROOT, "| %s | %d | %.3f | 通过 |%n",
                    sorters[i].name(), original.length, elapsedMilliseconds[i]);
        }
    }
}
```

### `Dataet/Dataset.java`

```java title="Dataet/Dataset.java"
package dataet;

import java.io.BufferedOutputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Random;

public final class Dataset {
    private Dataset() {}

    /** 生成覆盖 int 取值范围的随机整数。 */
    public static int[] generate(int count, long seed) {
        Random random = new Random(seed);
        int[] values = new int[count];
        for (int i = 0; i < values.length; i++) {
            values[i] = random.nextInt();
        }
        return values;
    }

    /** 文件依次保存时间种子、数据量和整数，统一使用大端字节序。 */
    public static void save(Path path, long seed, int[] values) throws IOException {
        Path temporaryPath = Files.createTempFile(path.getParent(), "random-ints-", ".tmp");
        try {
            try (DataOutputStream output = new DataOutputStream(
                    new BufferedOutputStream(Files.newOutputStream(temporaryPath)))) {
                output.writeLong(seed);
                output.writeInt(values.length);
                for (int value : values) {
                    output.writeInt(value);
                }
            }
            Files.move(temporaryPath, path, StandardCopyOption.REPLACE_EXISTING);
        } finally {
            Files.deleteIfExists(temporaryPath);
        }
    }
}
```

### `src/quicksort/QuickSort.java`

```java title="src/quicksort/QuickSort.java"
package quicksort;

public final class QuickSort {
    private QuickSort() {}

    /** 以中间元素为基准将数组原地升序排列。 */
    public static void sort(int[] values) {
        sortRange(values, 0, values.length - 1);
    }

    /** 双向扫描完成分区，递归处理较小区间以限制栈深度。 */
    private static void sortRange(int[] values, int low, int high) {
        while (low < high) {
            int pivot = values[low + (high - low) / 2];
            int left = low;
            int right = high;
            while (left <= right) {
                while (values[left] < pivot) {
                    left++;
                }
                while (values[right] > pivot) {
                    right--;
                }
                if (left <= right) {
                    int value = values[left];
                    values[left] = values[right];
                    values[right] = value;
                    left++;
                    right--;
                }
            }

            if (right - low < high - left) {
                sortRange(values, low, right);
                low = left;
            } else {
                sortRange(values, left, high);
                high = right;
            }
        }
    }
}
```

### `src/mergesort/MergeSort.java`

```java title="src/mergesort/MergeSort.java"
package mergesort;

public final class MergeSort {
    private MergeSort() {}

    /** 使用同一个辅助数组完成自顶向下的归并排序。 */
    public static void sort(int[] values) {
        if (values.length > 1) {
            sortRange(values, new int[values.length], 0, values.length);
        }
    }

    /** 递归排序左闭右开区间的两半，再将它们归并。 */
    private static void sortRange(int[] values, int[] buffer, int start, int end) {
        if (end - start < 2) {
            return;
        }
        int middle = start + (end - start) / 2;
        sortRange(values, buffer, start, middle);
        sortRange(values, buffer, middle, end);
        if (values[middle - 1] <= values[middle]) {
            return;
        }

        int left = start;
        int right = middle;
        int destination = start;
        while (left < middle && right < end) {
            buffer[destination++] = values[left] <= values[right] ? values[left++] : values[right++];
        }
        while (left < middle) {
            buffer[destination++] = values[left++];
        }
        while (right < end) {
            buffer[destination++] = values[right++];
        }
        System.arraycopy(buffer, start, values, start, end - start);
    }
}
```

### `src/insertionsort/InsertionSort.java`

```java title="src/insertionsort/InsertionSort.java"
package insertionsort;

public final class InsertionSort {
    private InsertionSort() {}

    /** 依次将未排序元素插入前方已有序的区间。 */
    public static void sort(int[] values) {
        for (int i = 1; i < values.length; i++) {
            int value = values[i];
            int position = i;
            while (position > 0 && values[position - 1] > value) {
                values[position] = values[position - 1];
                position--;
            }
            values[position] = value;
        }
    }
}
```

### `src/bubblesort/BubbleSort.java`

```java title="src/bubblesort/BubbleSort.java"
package bubblesort;

public final class BubbleSort {
    private BubbleSort() {}

    /** 比较相邻元素，每轮把未排序区间的最大值移到末尾。 */
    public static void sort(int[] values) {
        for (int end = values.length - 1; end > 0; end--) {
            boolean swapped = false;
            for (int i = 0; i < end; i++) {
                if (values[i] > values[i + 1]) {
                    int value = values[i];
                    values[i] = values[i + 1];
                    values[i + 1] = value;
                    swapped = true;
                }
            }
            if (!swapped) {
                return;
            }
        }
    }
}
```
