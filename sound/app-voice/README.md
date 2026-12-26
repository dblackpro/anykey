# 8bit speaker

Локальный NES DMC-стилизованный синтезатор речи: русский/английский, мужские и женский варианты eSpeak-NG, пресеты, экспорт WAV (48 kHz mono PCM16), настоящий MP3 (128 kbit/s) и редактируемый JSON. JSON хранит текст, название и все параметры; импорт пресета восстанавливает их. Пользовательские пресеты хранятся в localStorage. Текст не отправляется сервису TTS. Метрика без Вебвизора, поля защищены от записи клавиш.

По умолчанию DAO ANNOUNCER: параметры исходного игрового диктора из tools/nes-audio/voice_synth.py и russian_voice.py (eSpeak-NG m3, скорость 0.6, pitch 24, range 30, volume 110, pitch/resonance 0.82, DMC 106/28, LFSR noise, drive 2.15, growl 0.18 и эффект хвоста). Браузерный порт применяет WSOLA и цифровые фильтры вместо нативного Rubber Band/FFmpeg; звук в том же тембре, не гарантируется побитовое совпадение WAV. Никаких записанных фраз или внешнего API.

## Сторонние компоненты

- eSpeak-NG Emscripten 0.3.5: https://www.npmjs.com/package/@echogarden/espeak-ng-emscripten/v/0.3.5 ; исходный код и инструкция сборки https://github.com/echogarden-project/espeak-ng (fork), GPL-3.0. Сохранены неизменные машинный код и фонемы, метаданные FS урезаны до словарей en/ru, таблиц фонем, интонаций и вариантов голосов. Скопируйте COPYING. Данные разделены на пять фрагментов gzip; при загрузке объединяются и распаковываются в памяти.
- @breezystack/lamejs 1.2.7: https://www.npmjs.com/package/@breezystack/lamejs/v/1.2.7 ; код https://github.com/shijinyu/lamejs ; LGPL-3.0, лицензия в vendor.
- Press Start 2P: шрифт из пользовательской игры ДАО-ПЕЗДЫН, OFL-1.1, отдельная лицензия в fonts.

Сборка не требуется. Запускать через HTTP(S), не через file://. В текущих браузерах Web Worker + WebAssembly + DecompressionStream. Первый синтез загружает локальные данные голоса (~5 МБ), последующие быстрые.
