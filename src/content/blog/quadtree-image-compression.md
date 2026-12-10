---
title: "用四元树实现灰度图像压缩"
description: "通过像素极差控制递归分割，并展示三个阈值下的图像重建结果。"
publishedAt: "2026-12-10"
category: computer-science
tags: ["四元树","图像处理","C++"]
---

[实验源代码仓库](https://github.com/ADGaiNai6657/quadtree-image-compression)

## 实验思路

原图以八位灰度像素表示，灰度范围为 0–255。四元树的核心不是把图片无条件均分，而是根据局部灰度变化判断是否有必要继续细分。

对于区域 R，计算最大灰度 M、最小灰度 m 和像素平均值。当 M − m < d 时，直接用一个叶节点记录整数平均值；否则将区域沿水平和垂直方向分为四个象限，再递归执行同一规则。这里采用严格小于，等于阈值也会继续分割。奇数尺寸多出的一行或一列归到上半部或左半部，宽高为零的象限跳过。

重建时只需要树结构和各叶节点均值：从根区域出发，内部节点重新计算四个区域的范围，叶节点则将对应区域全部填充为均值。建树后原像素缓冲区不再参与重建。

每一层扫描的像素总数不超过 W×H，所以最坏建树时间为 O(WH log(max(W,H)))，恢复时间为 O(WH)，树的空间随实际节点数增长。当前实现没有把树序列化成压缩文件，输出的是恢复后的 TIFF，因此不能直接将叶节点比例当成文件压缩率。

## 运行结果

仓库提供的 `samples/cktboard.tif` 为 671×594 灰度图，共 398574 个像素。由于复现环境没有 OpenCV C++ 开发库，本次使用 Pillow 读取原始 TIFF，直接编译并运行仓库原样的 QuadTree 模板，生成三个恢复图。结果如下（GCC 14.2，C++20）：

| 阈值 d | 总节点数 | 叶节点数 |
| ---: | ---: | ---: |
| 30 | 250587 | 180233 |
| 50 | 172909 | 125276 |
| 100 | 91541 | 67223 |

![原图与三个阈值的恢复图对比](/images/blog/quadtree-comparison.jpg)

阈值越大，能够由单个均值表示的区域越多，叶节点数越少，但局部灰度变化也会被抹平。上图是本次实测生成的图像缩放拼图，并非模拟效果。

## 编译和运行

原项目使用 CMake 4.2、C++20 和 OpenCV（core、imgcodecs）。安装依赖后，在源码目录执行：

```bash
cmake -S . -B build
cmake --build build
./build/tree samples/cktboard.tif output
```

程序会对 d=30、50、100 分别重新建树，输出 `cktboard-d30.tif`、`cktboard-d50.tif` 和 `cktboard-d100.tif`。也支持传入目录批量处理 TIFF 文件。

## 完整代码

以下保留仓库中所有实验源码及构建配置，未省略函数或修改实现。第三方依赖、IDE 配置、构建启动器及数据集不属于实验源码。

### CMakeLists.txt

```cmake
cmake_minimum_required(VERSION 4.2)
project(tree)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

find_package(OpenCV REQUIRED COMPONENTS core imgcodecs)
add_executable(tree main.cpp)
target_include_directories(tree PRIVATE ${OpenCV_INCLUDE_DIRS})
target_link_libraries(tree PRIVATE ${OpenCV_LIBS})
```

### main.cpp

```cpp
#include "quadtree/QuadTree.h"

#include <algorithm>
#include <array>
#include <cctype>
#include <cstdint>
#include <filesystem>
#include <iostream>
#include <span>
#include <stdexcept>
#include <string>
#include <system_error>
#include <vector>

#include <opencv2/core/mat.hpp>
#include <opencv2/core/utils/logger.hpp>
#include <opencv2/imgcodecs.hpp>

namespace fs = std::filesystem;

namespace {

auto isTiff(const fs::path& path) -> bool {
    auto extension = path.extension().string();
    std::transform(extension.begin(), extension.end(), extension.begin(),//将扩展名置小写
                   [](unsigned char c) { return static_cast<char>(std::tolower(c)); });
    return extension == ".tif" || extension == ".tiff";
}

auto isWithin(const fs::path& path, const fs::path& directory) -> bool {
    std::error_code error;
    const auto normalizedPath = fs::weakly_canonical(path, error);
    if (error) {
        return false;
    }
    const auto normalizedDirectory = fs::weakly_canonical(directory, error);
    if (error) {
        return false;
    }

    auto pathIt = normalizedPath.begin();
    for (auto directoryIt = normalizedDirectory.begin(); directoryIt != normalizedDirectory.end();
         ++directoryIt, ++pathIt) {
        if (pathIt == normalizedPath.end() || *pathIt != *directoryIt) {
            return false;
        }
    }
    return true;
}

auto collectTiffFiles(const fs::path& directory) -> std::vector<fs::path> {
    std::vector<fs::path> files;
    std::error_code error;
    for (fs::recursive_directory_iterator it(directory, fs::directory_options::skip_permission_denied, error), end;
         it != end; it.increment(error)) {
        if (error) {
            std::cerr << "遍历目录时出错: " << error.message() << '\n';
            error.clear();
            continue;
        }

        std::error_code typeError;
        if (it->is_regular_file(typeError) && isTiff(it->path())) {
            files.push_back(it->path());
        }
    }
    std::sort(files.begin(), files.end());
    return files;
}

void processImage(const fs::path& inputPath, const fs::path& outputDirectory) {
    // OpenCV 将输入解码成 8 位灰度图。四元树使用连续的像素缓冲区。
    auto image = cv::imread(inputPath.string(), cv::IMREAD_GRAYSCALE);
    if (image.empty()) {
        throw std::runtime_error("无法读取图像 " + inputPath.string());
    }
    if (!image.isContinuous()) {
        image = image.clone();
    }
    using Pixel = std::uint8_t;
    const std::span<const Pixel> pixels(image.ptr<Pixel>(), image.total()); //打包一张tif,使用打包过的pointer遍历tif中的每一个pixel
    fs::create_directories(outputDirectory);

    // 每个阈值都从同一幅原图重新建树、还原和保存。
    constexpr std::array thresholds{30U, 50U, 100U};
    for (const auto threshold : thresholds) {
        const QuadTree<Pixel> tree(pixels, image.cols, image.rows, threshold);
        auto restored = tree.restore(); //处理一个tif
        const cv::Mat restoredImage(image.rows, image.cols, CV_8UC1, restored.data());  //将一位数组打包成cv处理的二维数组
        const auto filename = inputPath.stem().string() + "-d" + std::to_string(threshold) + ".tif";    //用于对外输出和命名输出的文件
        const auto outputPath = outputDirectory / filename;
        if (!cv::imwrite(outputPath.string(), restoredImage)) {
            throw std::runtime_error("无法保存图像 " + outputPath.string());
        }
        std::cout << "d=" << threshold << "  节点=" << tree.nodeCount()
                  << "  叶子=" << tree.leafCount() << "  " << outputPath.string() << '\n';
    }
}

} // namespace

int main(int argc, char* argv[]) {
    cv::utils::logging::setLogLevel(cv::utils::logging::LOG_LEVEL_ERROR);

    // 输入非法，必须传入图片或目录路径，可选传入输出路径。
    if (argc < 2 || argc > 3) {
        std::cerr << "用法 " << argv[0] << " <输入图像或目录> [输出目录，默认在输入旁边生成 output]\n";
        return 1;
    }

    try {
        const fs::path inputPath = argv[1];
        const bool inputIsDirectory = fs::is_directory(inputPath);
        const bool inputIsRegularFile = fs::is_regular_file(inputPath);
        if (!inputIsDirectory && !inputIsRegularFile) {
            throw std::runtime_error("输入路径不存在或类型不支持 " + inputPath.string());
        }

        const fs::path outputDirectory = argc == 3
            ? fs::path(argv[2])
            : (inputIsDirectory ? inputPath / "output" : inputPath.parent_path() / "output");
        std::cout << "输出目录: " << fs::absolute(outputDirectory).lexically_normal().string() << '\n';

        std::vector<fs::path> files;
        fs::path inputRoot;

        if (inputIsDirectory) {
            inputRoot = inputPath;
            files = collectTiffFiles(inputPath);
            std::erase_if(files, [&](const fs::path& file) { return isWithin(file, outputDirectory); });
        } else {
            files.push_back(inputPath);
        }

        if (files.empty()) {
            throw std::runtime_error("未找到可处理的 .tif/.tiff 文件");
        }

        std::size_t succeeded = 0;
        std::size_t failed = 0;
        for (const auto& file : files) {
            fs::path targetDirectory = outputDirectory;
            if (!inputRoot.empty()) {
                targetDirectory /= fs::relative(file, inputRoot).parent_path();
            }

            try {
                processImage(file, targetDirectory);
                ++succeeded;
            } catch (const std::exception& error) {
                ++failed;
                std::cerr << file.string() << ": " << error.what() << '\n';
            }
        }

        std::cout << "成功 " << succeeded << " 个，失败 " << failed << " 个\n";
        return failed == 0 ? 0 : 1;
    } catch (const std::exception& error) {
        std::cerr << error.what() << '\n';
        return 1;
    }
}
```

### quadtree/QuadTree.h

```cpp
#pragma once

#include <array>
#include <concepts>
#include <cstddef>
#include <memory>
#include <span>
#include <vector>

// 四元树只保存叶子的灰度均值，原图缓冲区仅在建树时使用。
template <std::unsigned_integral Pixel>
class QuadTree {
public:
    QuadTree(std::span<const Pixel> pixels,
             std::size_t width,
             std::size_t height,
             unsigned int threshold);

    auto restore() const -> std::vector<Pixel>;
    [[nodiscard]] auto nodeCount() const -> std::size_t;
    [[nodiscard]] auto leafCount() const -> std::size_t;

private:
    struct Region {
        std::size_t x;      //代表子图相较于原图的偏移量(同时作为下标)、宽高(从 1 开始计数)
        std::size_t y;
        std::size_t width;
        std::size_t height;
    };

    struct Node {
        Pixel average{};
        // 子节点顺序为左上、右上、左下、右下，空象限保留空指针。
        std::array<std::unique_ptr<Node>, 4> children{};
    };

    auto build(std::span<const Pixel> pixels,
               Region region,
               unsigned int threshold)
    -> std::unique_ptr<Node>;
    static auto split(Region region) -> std::array<Region, 4>;
    auto restoreRegion(const Node& node, Region region, std::span<Pixel> pixels) const -> void;

    std::size_t width_;     //代表全图有多大
    std::size_t height_;
    std::size_t nodeCount_ = 0;
    std::size_t leafCount_ = 0;
    std::unique_ptr<Node> root_;
};

#include "QuadTree.tpp"
```

### quadtree/QuadTree.tpp

```cpp
#pragma once
#include <algorithm>
#include <cstdint>
#include <limits>
#include <stdexcept>

template <std::unsigned_integral Pixel>
QuadTree<Pixel>::QuadTree(std::span<const Pixel> pixels,
                          std::size_t width,
                          std::size_t height,
                          const unsigned int threshold)
    : width_(width), height_(height) {
    static_assert(std::numeric_limits<Pixel>::digits == 8 || std::numeric_limits<Pixel>::digits == 16,
                  "Expected an 8- or 16-bit grayscale pixel");
    if (width == 0 || height == 0 || width > pixels.size() / height || width * height != pixels.size()) {
        throw std::invalid_argument("Image dimensions do not match the pixel buffer");
    }
    if (threshold == 0) {
        throw std::invalid_argument("The threshold must be positive");
    }
    root_ = build(pixels, {0, 0, width_, height_}, threshold);
}

template <std::unsigned_integral Pixel>
auto QuadTree<Pixel>::build(std::span<const Pixel> pixels,
                            Region region,
                            const unsigned int threshold)
    -> std::unique_ptr<Node> {
    auto node = std::make_unique<Node>();   //根节点
    ++nodeCount_;

    auto darkest = std::numeric_limits<Pixel>::max();
    Pixel brightest = 0;
    std::uint64_t sum = 0;
    for (std::size_t y = region.y; y < region.y + region.height; ++y) { //单位为行,一行行遍历子图
        const auto row = pixels.subspan(y * width_ + region.x, region.width);

        for (const auto pixel : row) {  //遍历子图的一行
            darkest = std::min(darkest, pixel); //0 - 255 越来越亮
            brightest = std::max(brightest, pixel);
            sum += pixel;
        }
    }

    // 灰度差严格小于阈值才停止，整数除法取均值的整数部分。
    if (static_cast<unsigned int>(brightest - darkest) < threshold) {
        node -> average = static_cast<Pixel>(sum / (region.width * region.height));
        ++leafCount_;
        return node;
    }

    //没有切分到阈值?接着递归拆分,直至找到
    const auto regions = split(region);
    for (std::size_t i = 0; i < regions.size(); ++i) {  // 0 .. 3
        if (regions[i].width != 0 && regions[i].height != 0) {  //当且仅当数据合法的时候尝试切分,切到0了直接return掉
            node -> children[i] = build(pixels, regions[i], threshold);
        }
    }
    return node;
}

template <std::unsigned_integral Pixel>
auto QuadTree<Pixel>::split(Region region) -> std::array<Region, 4> {
    // 奇数尺寸的额外一行或一列由于丢失精度而归到上半部或左半部。
    const auto right = region.width / 2;
    const auto bottom = region.height / 2;
    const auto left = region.width - right;
    const auto top = region.height - bottom;

    return {{{region.x, region.y, left, top},
             {region.x + left, region.y, right, top},
             {region.x, region.y + top, left, bottom},
             {region.x + left, region.y + top, right, bottom}}};
}

//restoreRegion函数的重签名,打包处理一个.tif
template <std::unsigned_integral Pixel>
auto QuadTree<Pixel>::restore() const -> std::vector<Pixel> {
    std::vector<Pixel> pixels(width_ * height_);
    restoreRegion(*root_, {0, 0, width_, height_}, pixels);
    return pixels;
}

template <std::unsigned_integral Pixel>
auto QuadTree<Pixel>::restoreRegion(const Node& node, Region region, std::span<Pixel> pixels) const -> void {
    //传入节点,并判断是否为叶子结点.只要发生划分,由于运算性质,其左上角必然为非空.故此判断是否为叶子结点(没有发生划分).如果是叶子结点(左上角为空),average
    // 只要发生划分，左上象限就非空。叶子用同一个均值填满整个区域。
    if (!node.children.front()) {   //是叶子?
        for (std::size_t y = region.y; y < region.y + region.height; ++y) { //行遍历
            auto row = pixels.subspan(y * width_ + region.x, region.width); //拿到那一行子图的视图
            std::fill(row.begin(), row.end(), node.average);    //是叶子? 使用average重新填充划分出来的子图
        }
        return;
    }

    //不是叶子?进行切分,并递归,直至找到叶子
    const auto regions = split(region);
    for (std::size_t i = 0; i < regions.size(); ++i) {
        if (node.children[i]) {
            restoreRegion(*node.children[i], regions[i], pixels);
        }
    }
}

template <std::unsigned_integral Pixel>
auto QuadTree<Pixel>::nodeCount() const -> std::size_t {
    return nodeCount_;
}

template <std::unsigned_integral Pixel>
auto QuadTree<Pixel>::leafCount() const -> std::size_t {
    return leafCount_;
}
```
