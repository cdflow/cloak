# Cloak

Tor с выбором стран узлов и анонимный браузер в одном окне.

## Установка

Windows 10/11 (PowerShell, зависимости не нужны):

```powershell
irm https://raw.githubusercontent.com/cdflow/cloak/main/install.ps1 | iex
```

Linux, зависимости:

```sh
sudo pacman -S --needed curl unzip gtk3 nss alsa-lib
sudo apt install curl unzip libgtk-3-0 libnss3 libgbm1 libasound2
```

Первая команда для Arch, вторая для Debian (на Debian 13 вместо `libasound2` пакет `libasound2t64`).

Установка:

```sh
curl -fsSL https://raw.githubusercontent.com/cdflow/cloak/main/install | sh
```

## Команды

```
cloak
cloak tor get
cloak tor start
cloak tor status
cloak tor stop
```

Обновление: повторите команду установки.

## Ограничения

- Выбор стран снижает анонимность, особенно для входного узла.
- Шрифты и canvas не подменяются. Если анонимность критична, берите Tor Browser или Tails.
- Защищён только трафик этого приложения и программ, подключённых к 127.0.0.1:9250.
- Tor берётся с dist.torproject.org, SHA-256 сверяется, GPG-подпись не проверяется.

Другие инструменты: [RESOURCES.md](RESOURCES.md)
