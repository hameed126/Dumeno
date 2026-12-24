# قفلة بالشيش، الضمنة على أصولها

لعبة ضمنة (دومينو) أونلاين: تلعب ضد الكمبيوتر، أو تفتح غرفة برمز وترسله لربعك.

[![Deploy to Render](https://render.com/images/deploy-to-render-button.svg)](https://render.com/deploy?repo=https://github.com/hameed126/dumeno)

## محتوى المجلد

| الملف | وش هو |
|---|---|
| `server.js` | السيرفر: يعرض الصفحة ويدير غرف اللعب أونلاين |
| `index.html` | اللعبة نفسها |
| `online.js` | وصلة اللعب أونلاين بين الصفحة والسيرفر |
| `package.json` | معلومات المشروع، ومكتبة وحدة بس (`ws`) |
| `render.yaml` | إعدادات Render للنشر بضغطة |
| `Dockerfile` | لو تبي ترفعها كحاوية Docker |

## التشغيل على جهازك (للتجربة)

تحتاج Node.js نسخة 18 أو أحدث.

```bash
npm install
npm start
```

افتح المتصفح على `http://localhost:3000`

## الرفع على سيرفر

### الطريقة الأولى: سيرفر VPS (مثل DigitalOcean أو Hostinger أو أي سيرفر Linux)

```bash
# ١. ارفع المجلد للسيرفر، وبعدين داخل المجلد:
npm install --omit=dev

# ٢. شغّلها بشكل دائم باستخدام pm2
npm install -g pm2
PORT=3000 pm2 start server.js --name qaflah
pm2 save
pm2 startup
```

بعدها خلّ Nginx يحوّل الدومين على المنفذ 3000. **مهم:** لازم تضيف إعدادات WebSocket وإلا اللعب أونلاين ما يشتغل:

```nginx
server {
    server_name example.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 3600s;
    }
}
```

وللقفل (https) استخدم: `sudo certbot --nginx -d example.com`

### الطريقة الثانية: منصات جاهزة (Render أو Railway أو Fly.io)

1. ارفع المجلد على GitHub
2. في المنصة اختر **Web Service** واربطه بالمستودع
3. أمر البناء: `npm install` ، وأمر التشغيل: `npm start`
4. المنصة تعطي المنفذ تلقائياً في المتغير `PORT`، والسيرفر يقراه بنفسه

### الطريقة الثالثة: Docker

```bash
docker build -t qaflah .
docker run -d -p 3000:3000 --restart unless-stopped qaflah
```

## ملاحظات

- **ما يشتغل على استضافة ملفات ثابتة بس** (مثل GitHub Pages أو استضافة HTML عادية)، لأن اللعب أونلاين يحتاج سيرفر Node.js شغّال. اللعب ضد الكمبيوتر يشتغل في أي مكان.
- الرابط `/health` يرد بـ `ok`، تقدر تستخدمه لمراقبة السيرفر.
- الغرف تنحفظ في ذاكرة السيرفر بس. لو أعدت تشغيل السيرفر، الألعاب الشغالة تنقطع.
- المضيف (اللي فتح الغرفة) هو اللي يدير اللعبة. لو طلع من الصفحة، الغرفة تنتهي.
