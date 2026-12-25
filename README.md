# 剧潮 · 抖音短剧热播监测

[打开日榜简报](https://bydshixing.github.io/juchao-douyin/) · [AI 漫剧](https://bydshixing.github.io/juchao-douyin/#ai-comic) · [排名变化](https://bydshixing.github.io/juchao-douyin/#changes)

围绕[短剧工程抖音日榜](https://www.duanjugongcheng.com/cn/bangdan/douyin)前 30 名计算分组平均热度、漫剧占比和可比较的跨日升降。重点剧目保留前三名、最多两部有依据的 AI 漫剧、升降幅度最大的各一部。首字图由网页生成。点击剧名可查分类说明和来源。

这是第三方日榜的独立分析。热度值和播放量的含义不同，缺失数据不补零。漫剧标签本身无法证明使用了 AI。参见[来源声明](https://www.duanjugongcheng.com/cn/data-disclaimer)。所有日期均按北京时间展示。

## 运行

本地使用 Python 3.12 或以上版本和现代浏览器。

```sh
python -B -m unittest discover -s collector
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

访问 [本地网页](http://127.0.0.1:8080/)。网页每分钟检查已发布的汇总文件。GitHub Actions 每天北京时间 19:17 计划检查一次日榜，实际执行时间可能延迟。任务仅在访问规则允许时读取一个公开日榜，遵守冷却时间。源站访问失败、数据不完整或榜期回退时保留上次成功结果。手动检查可在 Actions 中运行 Daily digest and Pages。推送代码不触发源站请求。

## 发布范围

Pages 仅发布 docs 中的五个指定静态文件。仓库保留生成简报所需的代码、核验依据和汇总。每次更新只提交汇总文件。请勿在公开仓库添加完整榜单、自有报表、访问凭证或本机数据库。
