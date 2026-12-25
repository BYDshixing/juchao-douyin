# 剧潮 · 抖音短剧热播监测

[打开日榜简报](https://bydshixing.github.io/juchao-douyin/) · [漫剧](https://bydshixing.github.io/juchao-douyin/#comics) · [排名变化](https://bydshixing.github.io/juchao-douyin/#changes)

按[短剧工程的抖音平台榜](https://www.duanjugongcheng.com/cn/bangdan/douyin)顺序分析前 50 名。页面始终显示当期实际条数。若当期公布 30 部，只展示 30 部，不跨平台、榜期或来源拼接。来源直接给出的热度值以万为单位。每部剧的相对热度以当期最高值为基准，每 5 名分组计算平均热度。仅在有上期名次的情况下展示升降。

所有漫剧统一标记，保留原榜名次。未标注体裁的作品不推断类别。可搜索、排序、分页、导出当前筛选范围、分享本期指定作品。旧版漫剧分类链接仍然有效。头图为原创装饰插画，非官方剧照。

数据来自第三方，热度值不代表播放量。榜期、采集时间均为北京时间。参见[来源声明](https://www.duanjugongcheng.com/cn/data-disclaimer)。

## 运行

本地使用 Python 3.12 或以上版本和现代浏览器。

```sh
python -B -m unittest discover -s collector
python -m http.server 8080 --bind 127.0.0.1 --directory docs
```

访问 [本地网页](http://127.0.0.1:8080/)。网页每分钟检查已发布的汇总文件。GitHub Actions 每小时第 17 分钟 计划检查一次日榜，实际执行时间可能延迟。任务仅在访问规则允许时读取一个公开日榜，遵守冷却时间。源站访问失败、数据不完整或榜期回退时保留上次成功结果并在页面提示。手动检查可在 Actions 中运行 Daily digest and Pages。推送代码不触发源站请求。

## 发布范围

运行 `python -B collector/bundle.py` 可将样式、脚本、插画与榜期数据打包成单个网页。Pages 仅发布生成的 public/index.html 和 public/brief.json，后者用于联网刷新。将 index.html 保存到电脑上也能离线打开。请勿上传原始网页、剧照、简介、自有报表、访问凭证或本机数据库。
