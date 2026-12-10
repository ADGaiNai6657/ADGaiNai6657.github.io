---
title: "用哈夫曼编码实现文本无损压缩"
description: "以《傲慢与偏见》为数据集，通过数组哈夫曼树、位打包和逐字节比对实现无损压缩。"
publishedAt: "2026-12-10"
category: computer-science
tags: ["哈夫曼树","无损压缩","C++"]
---

[实验源代码仓库](https://github.com/ADGaiNai6657/HuffmanCoding)

## 实验思路

哈夫曼编码是一种变长前缀编码，让高频符号使用较短的码字，低频符号使用较长的码字。本实验处理的是文件原始字节，而不是 Unicode 字符；这样 BOM、换行和多字节字符都能完整保留。

1. 使用长度为 256 的频次数组统计所有字节。
2. 将非零频次对应的叶节点放入最小优先队列，每次取两个最小节点合并，直到只剩根节点。
3. 用长度为 511 的静态数组保存树，左右孩子存数组下标。频次相同时按下标排序，保证解码端可重建同一棵树。
4. 深度优先遍历，左边记 0、右边记 1，得到每个字节的编码。单一符号采用 0。
5. 文件头以文本形式写入 256 个频次及换行，随后按高位到低位打包二进制编码，每八位输出一字节，尾部补零。
6. 解码时读取频次表、重建树、遍历比特流并在叶节点输出字节。以原始频次总和为停止条件，避免误解码尾部补零。

设文件有 N 字节、K 个不同字节值、编码位数为 B，则统计为 O(N)，建树为 O(K log K)，编码及解码处理位流为 O(B+N)。编码后的文件头也占空间，所以小文件不一定能获得压缩收益。

## 编译和运行

仓库使用 CMake 4.2 与 C++20，数据集路径由 CMake 编译定义提供。

```bash
cmake -S . -B build
cmake --build build
cd build
./HuffmanCoding
```

## 运行结果

本次使用 GCC 14.2、C++20 编译仓库原始源码，并对仓库中的 `Dataset/Pride and Prejudice.txt` 实际编码及解码。频次输出节选如下：

| 字节值 | 出现次数 | 频率 |
| ---: | ---: | ---: |
| 10 | 14911 | 1.9304% |
| 13 | 14911 | 1.9304% |
| 32 | 126128 | 16.3283% |
| 33 | 426 | 0.0551% |

终端输出节选：

```text
原文件大小 772448 字节
编码文件大小 447454 字节
压缩比（编码大小 / 原大小）57.93%
原文比对 完全一致
```

含频次文件头在内，实际减少 324994 字节，约节省 42.07% 的空间。额外使用 SHA-256 校验，原文件与解码文件的摘要完全相同：

```text
4d32e44d62c944d85f2634c4654d10ab097051eca75c77673a061c923bc5406b
```

这说明对于本次数据集，压缩过程没有丢失任何原始字节。

## 完整代码

以下保留仓库中所有实验源码及构建配置，未省略函数或修改实现。第三方依赖、IDE 配置、构建启动器及数据集不属于实验源码。

### CMakeLists.txt

```cmake
cmake_minimum_required(VERSION 4.2)
project(HuffmanCoding)

set(CMAKE_CXX_STANDARD 20)

add_executable(HuffmanCoding
        src/main.cpp
        src/encoder/Encoder.cpp
        src/decoder/Decoder.cpp
)
target_include_directories(HuffmanCoding PRIVATE "${CMAKE_CURRENT_SOURCE_DIR}/src")
target_compile_definitions(HuffmanCoding PRIVATE
    HUFFMAN_DATASET="${CMAKE_CURRENT_SOURCE_DIR}/Dataset/Pride and Prejudice.txt"
)
```

### src/huffman/HuffmanTree.h

```cpp
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>

class HuffmanTree {
public:
    static constexpr std::size_t alphabetSize = 256;
    using Frequencies = std::array<std::uint64_t, alphabetSize>;    //创建一个长度为alphaSize的,类型为uint64_t的数组,用来统计频率; 下标代表对应的char
    using Codes = std::array<std::string, alphabetSize>;    //创建一个长度为alphaSize的,类型为String的数组,用来存储每一个char所对应的code编码

    struct Node {
        std::uint64_t frequency = 0;
        unsigned char symbol = 0;   //存储的什么char
        int left = -1;      //当前树的存储使用静态数组孩子的存储方法,left代表左孩子在数组中的下标
        int right = -1;     //右孩子的数组下标

        [[nodiscard]] auto isLeaf() const -> bool;
    };

    explicit HuffmanTree(const Frequencies& frequencies);   //构造函数,传入频率数组

    [[nodiscard]] auto root() const -> int; //返回根节点数组下标
    [[nodiscard]] auto node(int index) const -> const Node&;    //传入下标,返回node的引用
    [[nodiscard]] auto codes() const -> Codes;  //encode后返回codes这个数组.值传递

private:
    auto assignCodes(int index, std::string& path, Codes& codes) const -> void;

    // 最多有 256 个叶子和 255 个内部节点，子节点用数组下标表示。
    std::array<Node, 2 * alphabetSize - 1> nodes_{};    //内部按照 叶子 - 非叶子 - 根节点 排列
    int root_ = -1; //根节点数组下标
};

#include "HuffmanTree.tpp"
```

### src/huffman/HuffmanTree.tpp

```cpp
#pragma once

#include <functional>
#include <queue>
#include <utility>
#include <vector>

inline auto HuffmanTree::Node::isLeaf() const -> bool {
    return left == -1;  //如果为非叶子结点,一定有左孩子.因此判断是否有左孩子即可
}

inline HuffmanTree::HuffmanTree(const Frequencies& frequencies) {
    // 频次相同时先取下标较小的节点，保证解码时能重建同一棵树。
    using Entry = std::pair<std::uint64_t, int>;    // <频数, (int) char>
    std::priority_queue<Entry, std::vector<Entry>, std::greater<>> pending; //使用pq数据结构并配合身std::greater,保证小频数的先被取出
    int next = 0;   //代表在 node_ 的下标

    for (std::size_t symbol = 0; symbol < frequencies.size(); ++symbol) {   //入叶子结点
        if (frequencies[symbol] != 0) {
            nodes_[next] = {frequencies[symbol], static_cast<unsigned char>(symbol)};
            pending.emplace(frequencies[symbol], next);
            next++;
        }
    }

    while (pending.size() > 1) {    //入非叶子结点; 反复进行构造,直至pending内的结点被消费的只有一个结点 -> 总频数的结点
        const auto [leftFrequency, left] = pending.top();   //选取两个频数最小的pair,组合成一个node,删除两个已用的小的后重新入列组合过的mode;
        pending.pop();
        const auto [rightFrequency, right] = pending.top();
        pending.pop();
        const auto frequency = leftFrequency + rightFrequency;
        nodes_[next] = {frequency, 0, left, right}; //将组合的node入node_数组.作为非叶子结点,不代表symbol,仅代表两个结点的频数之和
        pending.emplace(frequency, next);   //重新入列
        next++;
    }

    if (!pending.empty()) { //当消费到只有一个结点的时候,他的second即为根节点的下标
        root_ = pending.top().second;   //按照此规则,根节点会在node结点的最后一位有效位
    }
}

inline auto HuffmanTree::root() const -> int {
    return root_;
}

inline auto HuffmanTree::node(const int index) const -> const Node& {
    return nodes_[index];
}

inline auto HuffmanTree::codes() const -> Codes {
    Codes result{};
    if (root_ != -1) {
        std::string path;
        assignCodes(root_, path, result);
    }
    return result;
}

inline auto HuffmanTree::assignCodes(const int index, std::string& path, Codes& codes) const -> void {
    const auto& current = node(index);
    if (current.isLeaf()) { //是叶子?
        codes[current.symbol] = path.empty() ? "0" : path;  //对叶子进行编码
        return; //代表当前支树穷尽,返回至他的父节点
    }

    // 左边记 0，右边记 1。处理完两个分支后撤销本层路径。
    path.push_back('0');    //左支树编码尝试
    assignCodes(current.left, path, codes);
    path.back() = '1';  //左支树编码尝试到叶子结点,已穷尽,进行右支树编码尝试
    assignCodes(current.right, path, codes);
    path.pop_back();    //左右支树皆穷尽尝试,删去右编码,结束函数
}
```

### src/encoder/Encoder.h

```cpp
#pragma once

#include "huffman/HuffmanTree.h"

#include <filesystem>

// 编码并返回各字节的出现次数，供主程序打印统计结果。
auto encodeFile(const std::filesystem::path& inputPath,
                const std::filesystem::path& encodedPath) -> HuffmanTree::Frequencies;
```

### src/encoder/Encoder.cpp

```cpp
#include "encoder/Encoder.h"

#include <fstream>
#include <stdexcept>

auto encodeFile(const std::filesystem::path& inputPath,
                const std::filesystem::path& encodedPath) -> HuffmanTree::Frequencies {
    std::ifstream input(inputPath, std::ios::binary);
    if (!input) {
        throw std::runtime_error("无法打开原文件 " + inputPath.string());
    }

    HuffmanTree::Frequencies frequencies{};
    char byte;
    while (input.get(byte)) {
        ++frequencies[static_cast<unsigned char>(byte)];
    }   //制作频数表
    if (!input.eof() || input.bad()) {
        throw std::runtime_error("无法读取原文件 " + inputPath.string());
    }
    input.clear();  //清空input缓冲区
    input.seekg(0); //重置光标位置

    std::ofstream output(encodedPath, std::ios::binary);
    if (!output) {
        throw std::runtime_error("无法创建编码文件 " + encodedPath.string());
    }

    // 文件头按字节值顺序保存 256 个频次，换行后紧接压缩数据。
    for (const auto frequency : frequencies) {
        output << frequency << ' ';
    }
    output.put('\n');

    const HuffmanTree tree(frequencies);
    const auto codes = tree.codes();
    unsigned char packed = 0;
    int used = 0;

    // 每 8 位写出一个字节，末尾不足 8 位时在低位补零。
    while (input.get(byte)) {   //外层while遍历每一个codes[i]
        for (const auto bit : codes[static_cast<unsigned char>(byte)]) {    //内层for遍历每一个codes[i]的每一个bit
            packed = static_cast<unsigned char>((packed << 1) | (bit == '1'));  //通过位运算恢复出原来的编码, 自左向右 为 从低到高
            if (++used == 8) {  //已经使用了八个bit?发射出去.仅负责打包并发射,decode规则并不过问是否在一个byte内
                output.put(static_cast<char>(packed));
                packed = 0;
                used = 0;
            }
        }
    }
    if (used != 0) {
        output.put(static_cast<char>(packed << (8 - used)));
    }
    output.close();

    if (!input.eof() || input.bad() || !output) {
        throw std::runtime_error("编码失败 " + encodedPath.string());
    }
    return frequencies;
}
```

### src/decoder/Decoder.h

```cpp
#pragma once

#include <filesystem>

// 从编码文件读取频次并重建哈夫曼树，逐字节还原原文。
auto decodeFile(const std::filesystem::path& encodedPath,
                const std::filesystem::path& decodedPath) -> void;
```

### src/decoder/Decoder.cpp

```cpp
#include "decoder/Decoder.h"
#include "huffman/HuffmanTree.h"

#include <fstream>
#include <numeric>
#include <stdexcept>

auto decodeFile(const std::filesystem::path& encodedPath,
                const std::filesystem::path& decodedPath) -> void {
    std::ifstream input(encodedPath, std::ios::binary);
    if (!input) {
        throw std::runtime_error("无法打开编码文件 " + encodedPath.string());
    }

    HuffmanTree::Frequencies frequencies{};
    for (auto& frequency : frequencies) {   //frequencies[0..255]
        input >> frequency; //按照字节数序写入频数
    }
    // 精确消费文件头末尾的空格和换行，压缩数据也可能以空白字节开头。
    if (input.get() != ' ' || input.get() != '\n') {
        throw std::runtime_error("编码文件头无效 " + encodedPath.string());
    }

    std::ofstream output(decodedPath, std::ios::binary);
    if (!output) {
        throw std::runtime_error("无法创建解码文件 " + decodedPath.string());
    }

    const HuffmanTree tree(frequencies);    //根据频数数组构造哈夫曼树
    auto remaining = std::accumulate(frequencies.begin(), frequencies.end(), std::uint64_t{0});
    auto index = tree.root();
    char byte;

    // 按文件头中的原始字节总数停止，避免把尾部补零解码成字符。
    while (remaining != 0 && input.get(byte)) { //按照byte进行读取
        const auto packed = static_cast<unsigned char>(byte);
        for (int shift = 7; shift >= 0 && remaining != 0; shift--) {    //偏移量,记录取到高位所需要的偏移量
            const auto& current = tree.node(index); //根据我们解码出来的下标,进行引用
            // 单字符文件的树只有根节点，每个编码位还原一个字符。
            if (!current.isLeaf()) {    //当前节点非叶子?根据编码内容决定更改下标访问左子树或右子树
                index = ((packed >> shift) & 1) == 0 ? current.left : current.right;    //编码顺序为从左至右,故从左至右进行判断.0为左支树,1为右支树,jin
            }
            const auto& next = tree.node(index);
            if (next.isLeaf()) {    //找到叶子?
                output.put(static_cast<char>(next.symbol));
                remaining--;
                index = tree.root();    //重置index至根节点下标
            }
        }
    }

    output.close();
    if (remaining != 0 || !output) {
        throw std::runtime_error("解码失败 " + decodedPath.string());
    }
}
```

### src/main.cpp

```cpp
#include "decoder/Decoder.h"
#include "encoder/Encoder.h"

#include <algorithm>
#include <filesystem>
#include <fstream>
#include <iomanip>
#include <iostream>
#include <iterator>

namespace fs = std::filesystem;

namespace {

// 二进制比较保留原文的 BOM、换行和所有其他字节。
auto filesMatch(const fs::path& first, const fs::path& second) -> bool {
    std::ifstream original(first, std::ios::binary);
    std::ifstream decoded(second, std::ios::binary);
    return original && decoded && fs::file_size(first) == fs::file_size(second)
        && std::equal(std::istreambuf_iterator<char>(original), {},
                      std::istreambuf_iterator<char>(decoded), {});
}

} // namespace

int main() {
    try {
        const fs::path inputPath = HUFFMAN_DATASET;
        const fs::path encodedPath = "Pride and Prejudice.huf";
        const fs::path decodedPath = "Pride and Prejudice.decoded.txt";

        const auto frequencies = encodeFile(inputPath, encodedPath);
        const auto originalSize = fs::file_size(inputPath);
        const auto encodedSize = fs::file_size(encodedPath);

        std::cout << "字节值\t出现次数\t频率\n";
        for (std::size_t symbol = 0; symbol < frequencies.size(); ++symbol) {
            if (frequencies[symbol] != 0) {
                const auto percentage = 100.0 * frequencies[symbol] / originalSize;
                std::cout << symbol << '\t' << frequencies[symbol] << '\t'
                          << std::fixed << std::setprecision(4) << percentage << "%\n";
            }
        }

        std::cout << "原文件大小 " << originalSize << " 字节\n"
                  << "编码文件 " << fs::absolute(encodedPath) << '\n'
                  << "编码文件大小 " << encodedSize << " 字节\n";
        if (originalSize != 0) {
            std::cout << "压缩比（编码大小 / 原大小）"
                      << std::fixed << std::setprecision(2)
                      << 100.0 * encodedSize / originalSize << "%\n";
        }

        decodeFile(encodedPath, decodedPath);
        const auto matches = filesMatch(inputPath, decodedPath);
        std::cout << "解码文件 " << fs::absolute(decodedPath) << '\n'
                  << "原文比对 " << (matches ? "完全一致" : "不一致") << '\n';
        return matches ? 0 : 1;
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
```
