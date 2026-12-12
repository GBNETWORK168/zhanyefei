# 南恩通訊處（TN826）展業費查詢系統

純靜態網站（HTML/CSS/Vanilla JS）。資料由 build_data.py 從 e請款明細 TSV 與核撥通知單 JSON 產生。

更新方式：
    python3 build_data.py --asof 115/MM/DD   # 重建 data.json / data.js，並自動核對總計
    git add -A && git commit -m "更新資料" && git push
