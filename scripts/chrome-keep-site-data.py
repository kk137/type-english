#!/usr/bin/env python3
"""让 Chrome 退出时不再清除「敲英语」的学习记录。

用户的 Chrome 设置了「关闭所有窗口时清除 Cookie 及网站数据」，每次退出 Chrome，
http://127.0.0.1:4175 的 localStorage（学习记录）和 IndexedDB（自动备份的文件夹授权）都会被删掉。
本脚本在 Chrome 配置里给这个地址加一条「始终允许」例外，效果等同于在
设置 → 隐私与安全 → 第三方 Cookie → 「始终可以使用 Cookie 的网站」里手动添加；其他网站照旧退出即清除。

用法：
  python3 scripts/chrome-keep-site-data.py           # Chrome 必须已完全退出（Cmd+Q）
  python3 scripts/chrome-keep-site-data.py --check   # 只查看当前状态，不修改
  python3 scripts/chrome-keep-site-data.py --undo    # 删除这条例外
  --prefs <路径>                                      # 指定 Preferences 文件（测试用）

Chrome 运行时会用内存里的设置覆盖 Preferences，所以修改前必须完全退出 Chrome。
修改前会把原文件备份为 Preferences.bak-type-english-<时间>。
"""
import argparse
import json
import os
import shutil
import subprocess
import sys
import time

PATTERN = 'http://127.0.0.1:4175,*'   # Chrome 内容设置的「主模式,次模式」写法
ALLOW = 1
DEFAULT_PREFS = os.path.expanduser('~/Library/Application Support/Google/Chrome/Default/Preferences')


def chrome_running():
    return subprocess.run(['pgrep', '-x', 'Google Chrome'], capture_output=True).returncode == 0


def chrome_time_now():
    # Chrome 的时间戳：自 1601-01-01 起的微秒数
    return str(int((time.time() + 11644473600) * 1_000_000))


def describe(prefs):
    profile = prefs.get('profile', {})
    default = profile.get('default_content_setting_values', {}).get('cookies')
    label = {1: '允许', 2: '阻止', 4: '仅限本次会话（退出 Chrome 即清除）'}.get(default, '允许（Chrome 默认）')
    cookies = profile.get('content_settings', {}).get('exceptions', {}).get('cookies', {})
    # 在 Chrome 设置页手动添加时可能存成 127.0.0.1,* 等其他写法，都算
    rules = [key.split(',')[0] for key, rule in cookies.items() if '127.0.0.1' in key and rule.get('setting') == ALLOW]
    print(f'网站数据默认设置：{label}')
    print(f'127.0.0.1 例外：{"始终允许（退出不清除）· " + "、".join(rules) if rules else "无"}')


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--check', action='store_true', help='只查看状态')
    parser.add_argument('--undo', action='store_true', help='删除例外')
    parser.add_argument('--prefs', default=DEFAULT_PREFS, help='Preferences 文件路径')
    args = parser.parse_args()

    if not os.path.isfile(args.prefs):
        sys.exit(f'找不到 Chrome 配置文件：{args.prefs}')
    with open(args.prefs, encoding='utf-8') as file:
        prefs = json.load(file)

    if args.check:
        describe(prefs)
        return

    if args.prefs == DEFAULT_PREFS and chrome_running():
        sys.exit('Chrome 还在运行。请先按 Cmd+Q 完全退出 Chrome（不是只关窗口），再运行本脚本。')

    exceptions = prefs.setdefault('profile', {}).setdefault('content_settings', {}).setdefault('exceptions', {})
    cookies = exceptions.setdefault('cookies', {})
    if args.undo:
        if PATTERN not in cookies:
            print('本来就没有这条例外，未修改。')
            return
        del cookies[PATTERN]
    else:
        if cookies.get(PATTERN, {}).get('setting') == ALLOW:
            print('已经设置过了，未修改。')
            describe(prefs)
            return
        cookies[PATTERN] = {'expiration': '0', 'last_modified': chrome_time_now(), 'model': 0, 'setting': ALLOW}

    backup = f'{args.prefs}.bak-type-english-{time.strftime("%Y%m%d-%H%M%S")}'
    shutil.copy2(args.prefs, backup)
    # 先写临时文件再替换，避免写到一半损坏配置
    temp = f'{args.prefs}.tmp-type-english'
    with open(temp, 'w', encoding='utf-8') as file:
        json.dump(prefs, file, ensure_ascii=False, separators=(',', ':'))
    with open(temp, encoding='utf-8') as file:
        json.load(file)
    os.replace(temp, args.prefs)

    print(f'已{"删除" if args.undo else "添加"}例外：{PATTERN.split(",")[0]}')
    print(f'原配置已备份：{backup}')
    describe(prefs)


if __name__ == '__main__':
    main()
