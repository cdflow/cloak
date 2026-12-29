# Cloak

Tor, прокси и анонимный браузер в одном окне. Пока соединение не проверено, запросы заблокированы.

## Установка одной командой

Linux (Arch, Debian, Gentoo), нужны `git`, `curl`, `python3`:

```sh
git clone https://github.com/flowcdhome/cloak.git && cd cloak && sh install.sh
```

Windows (PowerShell, нужен git):

```powershell
git clone https://github.com/flowcdhome/cloak.git; cd cloak; powershell -ExecutionPolicy Bypass -File install.ps1
```

## Tor отдельными командами

| Действие | Linux | Windows |
|---|---|---|
| Скачать или обновить | `sh tor.sh get` | `powershell -ExecutionPolicy Bypass -File tor.ps1 get` |
| Запустить | `sh tor.sh start` | `... tor.ps1 start` |
| Остановить | `sh tor.sh stop` | `... tor.ps1 stop` |
| Проверить | `sh tor.sh status` | `... tor.ps1 status` |

Tor берётся с dist.torproject.org, SHA-256 сверяется (GPG-подпись не проверяется). Порт: 9250. Перед кнопкой «Подключить Tor» остановите Tor, запущенный командой.

Через пакеты: `sudo pacman -S tor && sudo systemctl start tor` или `sudo apt install tor` (порт 9050, поле «Свой прокси»: socks5://127.0.0.1:9050).

## Библиотеки для Linux

- Debian: `sudo apt install libgtk-3-0 libnss3 libgbm1 libasound2` (на Debian 13: `libasound2t64`)
- Arch: `sudo pacman -S --needed gtk3 nss alsa-lib`

## Как пользоваться

1. Выберите страны узлов или оставьте «Любая страна».
2. Нажмите «Подключить Tor»: появятся IP трёх узлов.
3. «Запустить тест» проверяет соединение, WebRTC и настройки браузера.
4. «Открыть браузер» открывает сайт с выбранными настройками.

## Ограничения

- Выбор стран сужает набор узлов и снижает анонимность, особенно для входного узла.
- Шрифты и canvas не подменяются. Если анонимность критична, берите Tor Browser или Tails.
- Защищён только трафик этого приложения.

Другие инструменты: [RESOURCES.md](RESOURCES.md)
