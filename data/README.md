# 数据合规说明

- 开发与上线必须使用自然资源部标准地图服务系统的最新矢量数据。
- 将下载的省级行政区 `GeoJSON` 文件命名为 `china_provinces.geojson` 并放置于本目录。
- 当前原型会检测该文件是否存在；若缺失则回退到 `demo_provinces.json` 的演示数据，不代表真实边界。
- 上线前需替换为官方数据并实现严格的 1:1 边界解析与渲染。

获取数据建议
- 官方标准地图服务系统（http://bzdt.ch.mnr.gov.cn/）提供 JPG/EPS 标准地图（带审图号），不直接提供 GeoJSON。合规发布需使用该底图或送审。
- 若需 GeoJSON 作为研发数据，可临时使用各省级“天地图”行政区划 GeoJSON或第三方 API，但上线前务必替换为官方底图或送审版本。

辅助抓取脚本（研发用）
- 位置：`splendid-china/tools/fetch_provinces.py`
- 依赖：Python3，无第三方库
- 用法（高德 API，研发占位）：
  1) 获取 Web 服务 Key：https://developer.amap.com/
  2) 运行：`python splendid-china/tools/fetch_provinces.py --amap-key <KEY>`
  3) 生成文件：`splendid-china/data/china_provinces.geojson`
- 说明：高德返回的行政边界为研发占位数据，不等同于审图号底图。正式发布需遵循审图要求。
