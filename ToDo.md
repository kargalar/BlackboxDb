
# Kaldığı yerden çalıştır (Ctrl+C ile istediğiniz zaman durdurabilirsiniz)
cd server;
npm run script:expand-catalog -- --no-seed

# Kuyruk durumunu kontrol et
npm run script:expand-catalog -- --status

# Sadece belirli sayıda görev işlemek isterseniz (örn. 500 görevlik parça)
npm run script:expand-catalog -- --no-seed --max-tasks 500

# Ağ hatası vb. yüzünden FAILED olmuş görevleri tekrar sıraya alıp devam et
npm run script:expand-catalog -- --no-seed --retry-failed


<!-- board game devam bgg -->
