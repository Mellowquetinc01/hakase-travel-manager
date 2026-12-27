"""Run with Python Playwright and Chromium, while serving the parent directory."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright, expect
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_PATH','/usr/bin/chromium'),args=['--no-sandbox'])
    ctx=browser.new_context(viewport={'width':393,'height':852},is_mobile=True,has_touch=True,accept_downloads=True)
    page=ctx.new_page(); errors=[];page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('dialog',lambda d:d.accept())
    page.goto('http://127.0.0.1:8765/')
    page.evaluate('navigator.serviceWorker.ready');page.wait_for_function('!!navigator.serviceWorker.controller')
    page.get_by_role('button',name='最初の旅行を作る').click()
    page.locator('#field-title').fill('日本一時帰国');page.locator('#field-start').fill('2027-01-03');page.locator('#field-end').fill('2027-01-20');page.get_by_role('button',name='保存',exact=True).click()
    expect(page.get_by_role('heading',name='日本一時帰国')).to_be_visible()
    sections=[('航空券','Test flight'),('日程','フライト'),('滞在先','ホテル'),('やること','市役所'),('買うもの','本'),('持ち物','充電器'),('書類','パスポート')]
    for label,title in sections:
        page.locator('.tile').filter(has_text=label).click();page.get_by_role('button',name='＋ 追加').click();page.locator('#field-title').fill(title)
        if label=='航空券':page.locator('#field-from').fill('BCN');page.locator('#field-to').fill('NRT');page.locator('#field-zone').select_option('Europe/Madrid');page.locator('#field-endZone').select_option('Asia/Tokyo');page.locator('#field-endDate').fill('2027-01-04')
        if label=='日程':page.locator('#field-time').fill('14:00');page.locator('#field-zone').select_option('Europe/Madrid');page.locator('#field-endDate').fill('2027-01-04');page.locator('#field-endTime').fill('11:00');page.locator('#field-transport').select_option('電車');page.locator('#field-departure').fill('東京駅');page.locator('#field-arrival').fill('京都駅');page.locator('#field-service').fill('JR')
        page.get_by_role('button',name='保存',exact=True).click();expect(page.get_by_role('heading',name=title)).to_be_visible()
        if label in ['やること','買うもの','持ち物','書類']:
            page.get_by_role('checkbox',name=title+' 完了').check();expect(page.get_by_role('checkbox',name=title+' 完了')).to_be_checked()
        page.get_by_role('button',name=title+' を編集').click();page.locator('#field-notes').fill('<script>plain text</script>');page.get_by_role('button',name='保存',exact=True).click();expect(page.get_by_text('<script>plain text</script>',exact=True)).to_be_visible()
        page.get_by_role('button',name='戻る').click()
    page.locator('.tile').filter(has_text='日程').click();expect(page.get_by_text('東京駅 → 京都駅',exact=False)).to_be_visible();page.get_by_role('button',name='戻る').click()
    page.screenshot(path='htm-home-preview.png',full_page=True)
    page.get_by_role('button',name='カレンダーを見る').click()
    expect(page.get_by_role('heading',name='2027年 1月')).to_be_visible()
    expect(page.locator('.calendar-band.cal-flights').first).to_be_visible()
    expect(page.locator('.calendar-band.cal-stays').first).to_be_visible()
    page.get_by_role('button',name='2027-01-04',exact=True).click()
    expect(page.locator('.calendar-detail.detail-flights')).to_contain_text('Test flight')
    page.get_by_role('button',name='次の月').click();expect(page.get_by_role('heading',name='2027年 2月')).to_be_visible()
    page.get_by_role('button',name='前の月').click();expect(page.get_by_role('heading',name='2027年 1月')).to_be_visible()
    page.get_by_role('button',name='2027-01-04',exact=True).click()
    page.screenshot(path='htm-calendar-preview.png',full_page=True)
    page.get_by_role('button',name='戻る').click()
    page.locator('.tile').filter(has_text='やること').click();page.get_by_role('searchbox').fill('不存在');expect(page.get_by_text('条件に一致する項目がありません。')).to_be_visible();page.get_by_role('searchbox').fill('');page.get_by_label('完了状況').select_option('open');expect(page.get_by_text('条件に一致する項目がありません。')).to_be_visible();page.get_by_label('完了状況').select_option('done');expect(page.get_by_role('heading',name='市役所')).to_be_visible()
    page.get_by_role('button',name='設定',exact=True).click()
    page.locator('#check-update').click();expect(page.get_by_text('現在は最新バージョン（v0.5.0）です。')).to_be_visible(timeout=35000)
    with page.expect_download() as dl:page.get_by_role('button',name='↓ バックアップを書き出す').click()
    backup=Path(dl.value.path()).read_bytes();assert len(json.loads(backup)['trips'][0]['items'])==7
    page.get_by_role('button',name='戻る').click();page.get_by_role('button',name='旅行を切り替える').click();page.get_by_role('button',name='＋ 新規旅行').click();page.locator('#field-title').fill('旅行2');page.get_by_role('button',name='保存',exact=True).click();expect(page.get_by_role('heading',name='旅行2')).to_be_visible();page.locator('.tile').filter(has_text='日程').click();expect(page.get_by_text('まだ項目がありません。')).to_be_visible()
    page.get_by_role('button',name='設定',exact=True).click();page.locator('#import-file').set_input_files({'name':'bad.json','mimeType':'application/json','buffer':b'{"version":999}'});expect(page.get_by_text('復元できませんでした。',exact=False)).to_be_visible();assert len(page.evaluate('JSON.parse(localStorage.getItem("hakase-travel-manager-v1")).trips'))==2
    page.locator('#import-file').set_input_files({'name':'backup.json','mimeType':'application/json','buffer':backup});expect(page.get_by_role('heading',name='日本一時帰国')).to_be_visible();assert len(page.evaluate('JSON.parse(localStorage.getItem("hakase-travel-manager-v1")).trips'))==1
    ctx.set_offline(True);page.reload();expect(page.get_by_role('heading',name='日本一時帰国')).to_be_visible();page.get_by_role('button',name='カレンダーを見る').click();expect(page.locator('.calendar-band.cal-flights').first).to_be_visible();page.get_by_role('button',name='戻る').click();page.locator('.tile').filter(has_text='持ち物').click();expect(page.get_by_role('checkbox',name='充電器 完了')).to_be_checked();page.get_by_role('checkbox',name='充電器 完了').uncheck();page.reload();page.locator('.tile').filter(has_text='持ち物').click();expect(page.get_by_role('checkbox',name='充電器 完了')).not_to_be_checked();page.get_by_role('button',name='充電器 を編集').click();page.get_by_role('button',name='この項目を削除').click();expect(page.get_by_text('まだ項目がありません。')).to_be_visible();assert not errors,errors
    print('PASS: all seven sections, calendar, edit, checklist, search/filter, backup, trip isolation, invalid import, restore, offline reload/edit/delete; no page errors')
    browser.close()
