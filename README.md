# 980 FX Studio - updates

This repository is the update channel of **980 FX Studio** (c) 980. Every copy of the tool reads it when it opens and installs a newer version by itself.

| File | What it is |
|---|---|
| `manifest.json` | the newest version number and the list of its files |
| `files/` | the tool files of that version |
| `bans.json` | license keys that are stopped (Key IDs) |

## Stop a key for everyone

1. In the tool: **Change Key -> Owner -> Ban** on the key, then **Export list**.
2. Here on GitHub: **Add file -> Upload files**, drop the new `bans.json`, then **Commit changes**.

Every copy of the tool picks it up the next time it opens (GitHub can take up to 5 minutes to show the new file).

Do not edit `manifest.json` or `files/` by hand.

---

# تحديثات 980 FX Studio

هذا المكان اللي الأداة تاخذ منه التحديثات. كل نسخة من الأداة تشيك هني أول ما تنفتح، وإذا فيه نسخة أجدد تنزلها لحالها.

## توقيف مفتاح عند الكل

1. في الأداة: **Change Key** ثم **Ban** على المفتاح، وبعدها **Export list**.
2. هني في GitHub: **Add file** ثم **Upload files**، حط ملف `bans.json` الجديد، واضغط **Commit changes**.

يوقف عند الكل أول ما يفتحون الأداة (GitHub ممكن ياخذ لين 5 دقايق).

لا تعدل `manifest.json` أو مجلد `files` بيدك.
