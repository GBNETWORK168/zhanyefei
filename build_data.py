#!/usr/bin/env python3
"""由 e請款明細 TSV 與核撥通知單解析 JSON 產生 data.json / data.js。
用法: python3 build_data.py [--asof 115/12/08] [--version 115/12/13] [--tsv PATH] [--parsed PATH]
分類邏輯與 /workspace/zhanyefei/make_xlsx.py 完全一致。"""
import csv, json, sys, argparse, datetime, os, collections

here = os.path.dirname(os.path.abspath(__file__))
ap = argparse.ArgumentParser()
ap.add_argument('--tsv', default='/workspace/zhanyefei/explore/115_details.tsv')
ap.add_argument('--parsed', default='/workspace/zhanyefei/parsed.json')
ap.add_argument('--asof', default='115/12/08', help='資料基準日（民國年/月/日）')
ap.add_argument('--version', default=None, help='版本號，預設為今天民國日期')
ap.add_argument('--out', default=here)
a = ap.parse_args()

if a.version is None:
    t = datetime.date.today()
    a.version = '%d/%02d/%02d' % (t.year - 1911, t.month, t.day)

# ---------- 115 年收支明細 ----------
rows = list(csv.reader(open(a.tsv, encoding='utf-8'), delimiter='\t'))
hdr, data = rows[0], rows[1:]
ix = {h: i for i, h in enumerate(hdr)}

def cat(amt, note):  # 與 make_xlsx.py 相同
    if amt > 0:
        return '限額核撥' if '限額核撥' in note else '獎勵'
    if '展業費' in note:
        return '月展業費請領'
    if '預支款' in note:
        return '預支款'
    return '分攤與其他'

ledger = []
for r in data:
    amt = int(r[ix['表單金額']].replace(',', ''))
    note = r[ix['表單備註']]
    status = r[ix['狀態']]
    date = r[ix['表單日期']]
    if status == '會計核准':
        kind = '收入' if amt > 0 else '支出'
    else:
        kind = '簽核完成'
    ledger.append({
        'status': status, 'kind': kind, 'id': r[ix['表單編號']], 'date': date,
        'month': date[:6],  # 115/12
        'applyYm': r[ix['申請年月']], 'item': r[ix['限額事項']],
        'amount': amt, 'voucher': r[ix['傳票號碼']], 'note': note,
        'category': cat(amt, note),
    })
ledger.sort(key=lambda x: (x['date'], x['id']), reverse=True)

appr = [x for x in ledger if x['status'] == '會計核准']
pend = [x for x in ledger if x['status'] != '會計核准']
def s(l): return sum(x['amount'] for x in l)
cats = ['限額核撥', '獎勵', '月展業費請領', '預支款', '分攤與其他']
cat_sum = {c: {'count': len([x for x in appr if x['category'] == c]),
               'amount': s([x for x in appr if x['category'] == c])} for c in cats}
income = [x for x in appr if x['amount'] > 0]
expense = [x for x in appr if x['amount'] < 0]
ledger_tot = {
    'incomeCount': len(income), 'income': s(income),
    'expenseCount': len(expense), 'expense': s(expense),
    'approvedCount': len(appr), 'approvedNet': s(appr),
    'pendingCount': len(pend), 'pending': s(pend),
    'balance': s(appr) + s(pend),
    'byCategory': cat_sum,
}

# ---------- 18 個月核撥 ----------
parsed = json.load(open(a.parsed, encoding='utf-8'))
dm = {}
for x in parsed:
    if x['kind'] == '通訊處展業費':
        dm[x['notice_ym']] = x
sub = {}
for x in parsed:  # 同月重複通知單只計一次
    if x['kind'] == '分處專案展業費':
        sub.setdefault(x['notice_ym'], x['核撥金額'])
months = []
for ym in sorted(dm):
    x = dm[ym]
    months.append({
        'ym': ym, 'label': '%s/%s' % (ym[:3], ym[3:]), 'year': ym[:3],
        'fyc': x['核實FYC'], 'fyc4': x['FYCx4pct'], 'headcount': x['實動人力'],
        'headcountPay': x['人力x500'], 'deduct': x['負項扣款'],
        'deductDetail': [{'item': d['item'], 'ym': d['費用年月'], 'amount': d['金額']} for d in x['負項扣款明細']],
        'dm': x['實際核撥額度'], 'branch': sub.get(ym, 0),
        'total': x['實際核撥額度'] + sub.get(ym, 0),
        'calcOk': x['formula_calc'] == x['實際核撥額度'],
        'noticeDate': x['file_date_fmt'], 'unit': x['unit'],
    })
month_tot = {
    'count': len(months), 'dm': sum(m['dm'] for m in months),
    'branch': sum(m['branch'] for m in months), 'total': sum(m['total'] for m in months),
    'fyc': sum(m['fyc'] for m in months), 'fyc4': sum(m['fyc4'] for m in months),
    'headcountPay': sum(m['headcountPay'] for m in months), 'deduct': sum(m['deduct'] for m in months),
}

# ---------- 驗證（不符即中止，不寫檔） ----------
exp = dict(
    n=len(ledger) == 50, appr=len(appr) == 49, pend=len(pend) == 1,
    inc=(ledger_tot['incomeCount'], ledger_tot['income']) == (32, 791177),
    expn=(ledger_tot['expenseCount'], ledger_tot['expense']) == (17, -310474),
    c1=cat_sum['限額核撥']['amount'] == 658423, c2=cat_sum['獎勵']['amount'] == 132754,
    c3=cat_sum['月展業費請領']['amount'] == -191341, c4=cat_sum['預支款']['amount'] == -106500,
    c5=cat_sum['分攤與其他']['amount'] == -12633,
    net=ledger_tot['approvedNet'] == 480703, pend_amt=ledger_tot['pending'] == -608,
    bal=ledger_tot['balance'] == 480095,
    m18=month_tot['count'] == 18, mdm=month_tot['dm'] == 783974,
    mbr=month_tot['branch'] == 180000, mtot=month_tot['total'] == 963974,
    calc=all(m['calcOk'] for m in months),
)
bad = [k for k, v in exp.items() if not v]
if bad and not os.environ.get('SKIP_CHECK'):
    sys.exit('核對失敗（資料已更新或有誤，請人工確認後以 SKIP_CHECK=1 重建）: %s\n%s' % (bad, json.dumps(ledger_tot, ensure_ascii=False)))
if bad:
    print('警告：與 115/12/08 基準數字不同，已略過核對:', bad)

out = {
    'meta': {'title': '南恩通訊處（TN826）展業費查詢系統', 'asof': a.asof, 'version': a.version,
             'ledgerSource': 'e請款 限額查詢（TN826 南恩通訊處，事項＝全部，會計核准＋簽核完成）',
             'monthSource': '展業費核撥額度通知單（114/06～115/11，缺 114/05）',
             'checks': {k: bool(v) for k, v in exp.items()}},
    'ledger': ledger, 'ledgerTotals': ledger_tot,
    'months': months, 'monthTotals': month_tot,
}
js = json.dumps(out, ensure_ascii=False, indent=1)
open(os.path.join(a.out, 'data.json'), 'w', encoding='utf-8').write(js)
open(os.path.join(a.out, 'data.js'), 'w', encoding='utf-8').write('window.DATA=' + json.dumps(out, ensure_ascii=False) + ';')
print('OK', json.dumps(ledger_tot, ensure_ascii=False))
print('months', json.dumps(month_tot, ensure_ascii=False), '版本', a.version, '基準日', a.asof)
