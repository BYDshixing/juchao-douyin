# 剧潮 · 抖音爆款短剧日榜

[打开热播日榜](https://bydshixing.github.io/juchao-douyin/) · [漫剧](https://bydshixing.github.io/juchao-douyin/#comics) · [排名变化](https://bydshixing.github.io/juchao-douyin/#changes)

跟踪抖音短剧日榜前 50 名，查看热度分布、漫剧占比和排名升降。若当期只公布 30 部，页面就展示这 30 部，保留原榜名次。支持按剧名搜索、排序、导出筛选结果和分享单部作品。

云端计划每小时检查一次第三方日榜。网页显示榜期和最近成功采集时间，均为北京时间。热度值不代表实时播放量。

<details>
<summary>数据说明</summary>

数据取自[短剧工程的抖音平台榜](https://www.duanjugongcheng.com/cn/bangdan/douyin)，可查阅[来源声明](https://www.duanjugongcheng.com/cn/data-disclaimer)。本项目未接入抖音官方实时接口。

- 榜单按原始顺序展示，不跨平台或榜期拼接。仅在有上期名次时计算升降。
- 热度值以万为单位。横条以当期最高热度为基准，分布图每 5 名计算一组平均值。
- 漫剧统一标记。未标注体裁的作品不推断类别。前三名卡片随榜单自动更新剧名、排名和热度值，无需配图。

</details>

## 运行

本地使用 Python 3.12 或以上版本和现代浏览器。

```sh
python -B -m unittest discover -s collector
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

访问[本地网页](http://127.0.0.1:8080/)。网页每分钟检查已发布的汇总文件。GitHub Actions 计划在每小时的第 17 分钟检查日榜，实际执行时间可能延迟。任务遵守来源的访问规则和冷却时间。源站访问失败、数据不完整或榜期回退时，页面保留上次成功结果并提示原因。手动检查可在 Actions 中运行 Daily digest and Pages。推送代码不触发源站请求。

## 发布范围

运行 `python -B collector/bundle.py` 可将样式、脚本与榜期数据打包成单个网页。Pages 仅发布生成的 public/index.html 和 public/brief.json，后者用于联网刷新。将 index.html 保存到电脑上也能离线打开。请勿上传原始网页、剧照、简介、自有报表、访问凭证或本机数据库。
