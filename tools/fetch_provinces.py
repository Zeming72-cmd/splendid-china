#!/usr/bin/env python3
import os
import sys
import json
import time
import argparse
import urllib.request
import urllib.parse

AMAP_ENDPOINT = 'https://restapi.amap.com/v3/config/district'

ADCODE_LIST = {
    '110000':'北京市','120000':'天津市','130000':'河北省','140000':'山西省','150000':'内蒙古自治区',
    '210000':'辽宁省','220000':'吉林省','230000':'黑龙江省','310000':'上海市','320000':'江苏省',
    '330000':'浙江省','340000':'安徽省','350000':'福建省','360000':'江西省','370000':'山东省',
    '410000':'河南省','420000':'湖北省','430000':'湖南省','440000':'广东省','450000':'广西壮族自治区',
    '460000':'海南省','500000':'重庆市','510000':'四川省','520000':'贵州省','530000':'云南省',
    '540000':'西藏自治区','610000':'陕西省','620000':'甘肃省','630000':'青海省','640000':'宁夏回族自治区',
    '650000':'新疆维吾尔自治区','710000':'台湾省','810000':'香港特别行政区','820000':'澳门特别行政区'
}

def amap_request(key: str, keyword: str) -> dict:
    qs = urllib.parse.urlencode({
        'key': key,
        'keywords': keyword,
        'subdistrict': 0,
        'extensions': 'all'
    })
    url = f'{AMAP_ENDPOINT}?{qs}'
    with urllib.request.urlopen(url, timeout=20) as resp:
        body = resp.read().decode('utf-8')
        return json.loads(body)

def polyline_to_geojson(district: dict) -> dict:
    polyline = district.get('polyline')
    if not polyline:
        return {'type': 'Polygon', 'coordinates': []}
    parts = polyline.split('|')
    if len(parts) > 1:
        coords = []
        for part in parts:
            ring = []
            for pair in part.split(';'):
                if not pair:
                    continue
                x,y = pair.split(',')
                ring.append([float(x), float(y)])
            coords.append([ring])
        return {'type':'MultiPolygon','coordinates':coords}
    else:
        ring = []
        for pair in parts[0].split(';'):
            if not pair:
                continue
            x,y = pair.split(',')
            ring.append([float(x), float(y)])
        return {'type':'Polygon','coordinates':[ring]}

def fetch_all_amap(key: str) -> dict:
    features = []
    for adcode, name in ADCODE_LIST.items():
        data = amap_request(key, adcode)
        districts = data.get('districts') or []
        if not districts:
            print(f'[WARN] {name}({adcode}) 无数据')
            continue
        gj = polyline_to_geojson(districts[0])
        feat = {
            'type':'Feature',
            'geometry': gj,
            'properties': {
                'name': name,
                'adcode': adcode,
                'source': 'amap'
            }
        }
        features.append(feat)
        print(f'[OK] {name}({adcode})')
        time.sleep(0.15)
    return {'type':'FeatureCollection','features':features}

def main():
    parser = argparse.ArgumentParser(description='抓取省级行政区 GeoJSON')
    parser.add_argument('--provider', choices=['amap'], default='amap')
    parser.add_argument('--amap-key', default=os.getenv('AMAP_KEY'), help='高德 Web 服务 Key')
    parser.add_argument('--output', default=os.path.join(os.path.dirname(__file__), '..', 'data', 'china_provinces.geojson'))
    args = parser.parse_args()

    if args.provider == 'amap':
        if not args.amap_key:
            print('[ERROR] 未提供 AMAP_KEY。请设置环境变量 AMAP_KEY 或通过 --amap-key 传入')
            sys.exit(2)
        dataset = fetch_all_amap(args.amap_key)
        out_path = os.path.abspath(args.output)
        os.makedirs(os.path.dirname(out_path), exist_ok=True)
        with open(out_path, 'w', encoding='utf-8') as f:
            json.dump(dataset, f, ensure_ascii=False)
        print(f'[DONE] 写入 {out_path}')
    else:
        print('[ERROR] 未支持的 provider')
        sys.exit(3)

if __name__ == '__main__':
    main()

