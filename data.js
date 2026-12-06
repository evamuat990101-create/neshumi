// Данные игры. СОБРАНО АВТОМАТИЧЕСКИ из дизайн/*.json и маркетинг/в_игре.md (инструменты/собрать_данные.cjs).
// Карты — дизайнер уровней, экономика и персонажи — экономист, тексты — комьюнити-менеджер.
export const MAPS = [
 {
  "id": "detsad_romashka",
  "name": "Детсад «Ромашка»",
  "tagline": "Тихий час затянулся на тридцать лет.",
  "story": "Кроватки до сих пор заправлены, а в раздевалке висят крошечные куртки. По коридорам ходит Сторож — он очень не любит шум в тихий час.",
  "baseDifficulty": 1,
  "unlockStars": 0,
  "layout": "rooms",
  "size": 15,
  "seed": 101,
  "palette": {
   "wall": "#a8c8a0",
   "floor": "#8a5a3c",
   "ceiling": "#e6e0d0",
   "fog": "#2a2620",
   "lamp": "#fff1c9"
  },
  "light": {
   "ambient": 0.5,
   "lamps": 0.85,
   "flicker": 0.05,
   "fog": 0.03
  },
  "props": [
   "bed",
   "bench",
   "cabinet",
   "boxes",
   "slide"
  ],
  "hazards": [
   "doors"
  ],
  "monsters": {
   "easy": [
    "stalker"
   ],
   "normal": [
    "stalker"
   ],
   "hard": [
    "stalker"
   ],
   "nightmare": [
    "stalker",
    "listener"
   ]
  },
  "lootTiers": [
   1,
   2
  ],
  "themedLoot": [
   {
    "name": "Плюшевый мишка",
    "tier": 1,
    "shape": "toy",
    "color": "#c89a7a"
   },
   {
    "name": "Кубики с буквами",
    "tier": 1,
    "shape": "box",
    "color": "#e05a4a"
   },
   {
    "name": "Эмалированный горшок",
    "tier": 2,
    "shape": "cup",
    "color": "#e8e4d8"
   },
   {
    "name": "Неваляшка",
    "tier": 2,
    "shape": "toy",
    "color": "#d9443a"
   },
   {
    "name": "Кассетный магнитофон",
    "tier": 3,
    "shape": "box",
    "color": "#3a3a3a"
   }
  ],
  "timer": 180,
  "music": "calm",
  "tip": "Сторож медленный. Увидел его — уйди за угол и пригнись."
 },
 {
  "id": "shkola_13",
  "name": "Школа №13",
  "tagline": "Звонок на урок прозвенел. Учеников нет.",
  "story": "В кабинете физики пахнет мелом, в столовой кто-то оставил поднос с компотом. Слухач слепой, но слышит, как скрипит каждая половица.",
  "baseDifficulty": 1,
  "unlockStars": 2,
  "layout": "rooms",
  "size": 17,
  "seed": 213,
  "palette": {
   "wall": "#7fa6b8",
   "floor": "#6e4b33",
   "ceiling": "#dcdcd2",
   "fog": "#151a1f",
   "lamp": "#e8f0ff"
  },
  "light": {
   "ambient": 0.4,
   "lamps": 0.7,
   "flicker": 0.1,
   "fog": 0.04
  },
  "props": [
   "desk",
   "locker",
   "bench",
   "cabinet",
   "tv"
  ],
  "hazards": [
   "doors",
   "glass"
  ],
  "monsters": {
   "easy": [
    "listener"
   ],
   "normal": [
    "listener"
   ],
   "hard": [
    "listener",
    "stalker"
   ],
   "nightmare": [
    "listener",
    "listener",
    "stalker"
   ]
  },
  "lootTiers": [
   1,
   3
  ],
  "themedLoot": [
   {
    "name": "Дневник с двойками",
    "tier": 1,
    "shape": "book",
    "color": "#3a5a9a"
   },
   {
    "name": "Глобус",
    "tier": 2,
    "shape": "sphere",
    "color": "#3f8fc0"
   },
   {
    "name": "Классный журнал",
    "tier": 2,
    "shape": "book",
    "color": "#7a2a2a"
   },
   {
    "name": "Кубок за олимпиаду",
    "tier": 3,
    "shape": "cup",
    "color": "#d4af37"
   },
   {
    "name": "Серебряная медаль",
    "tier": 4,
    "shape": "coin",
    "color": "#c0c0c0"
   }
  ],
  "timer": 200,
  "music": "tense",
  "tip": "Слухач слепой. Пригнись и крадись — он пройдёт мимо."
 },
 {
  "id": "yellow_corridors",
  "name": "Жёлтые коридоры",
  "tagline": "Ты свернул не туда. Теперь все повороты — не туда.",
  "story": "Бесконечный пустой офис с гудящими лампами и сырым ковролином. Нюхач идёт ровно по твоим следам — не возвращайся туда, где уже был.",
  "baseDifficulty": 2,
  "unlockStars": 4,
  "layout": "maze",
  "size": 19,
  "seed": 307,
  "palette": {
   "wall": "#d6c26a",
   "floor": "#9c8a4e",
   "ceiling": "#e3d9a8",
   "fog": "#2b2610",
   "lamp": "#fff7c2"
  },
  "light": {
   "ambient": 0.45,
   "lamps": 0.9,
   "flicker": 0.4,
   "fog": 0.05
  },
  "props": [
   "pillar",
   "sofa",
   "boxes",
   "desk"
  ],
  "hazards": [
   "flicker"
  ],
  "monsters": {
   "easy": [
    "hound"
   ],
   "normal": [
    "hound"
   ],
   "hard": [
    "hound",
    "listener"
   ],
   "nightmare": [
    "hound",
    "listener",
    "stalker"
   ]
  },
  "lootTiers": [
   2,
   3
  ],
  "themedLoot": [
   {
    "name": "Банка тёплой газировки",
    "tier": 1,
    "shape": "can",
    "color": "#e0c030"
   },
   {
    "name": "Жёлтый плафон",
    "tier": 2,
    "shape": "sphere",
    "color": "#f5e27a"
   },
   {
    "name": "Потерянный пейджер",
    "tier": 3,
    "shape": "phone",
    "color": "#2b2b2b"
   },
   {
    "name": "Дискета «НЕ ОТКРЫВАТЬ»",
    "tier": 3,
    "shape": "disk",
    "color": "#2a4f8f"
   },
   {
    "name": "Часы, идущие назад",
    "tier": 4,
    "shape": "watch",
    "color": "#d8c070"
   }
  ],
  "timer": 220,
  "music": "eerie",
  "tip": "Нюхач чует твой след 20 секунд. Петляй и не топчись на месте!"
 },
 {
  "id": "gorbolnitsa_3",
  "name": "Горбольница №3",
  "tagline": "Гипсовый пациент не двигается. Пока ты смотришь.",
  "story": "В травматологии остались гипсовые слепки, и один из них слишком похож на человека. Отвернёшься — и он уже на шаг ближе.",
  "baseDifficulty": 2,
  "unlockStars": 6,
  "layout": "mixed",
  "size": 21,
  "seed": 419,
  "palette": {
   "wall": "#8fb5a8",
   "floor": "#5d6660",
   "ceiling": "#d3d8d2",
   "fog": "#0f1513",
   "lamp": "#d8fff0"
  },
  "light": {
   "ambient": 0.3,
   "lamps": 0.6,
   "flicker": 0.55,
   "fog": 0.05
  },
  "props": [
   "bed",
   "wheelchair",
   "cart",
   "cabinet",
   "bench"
  ],
  "hazards": [
   "flicker",
   "doors"
  ],
  "monsters": {
   "easy": [
    "statue"
   ],
   "normal": [
    "statue"
   ],
   "hard": [
    "statue",
    "hound"
   ],
   "nightmare": [
    "statue",
    "statue",
    "listener"
   ]
  },
  "lootTiers": [
   2,
   4
  ],
  "themedLoot": [
   {
    "name": "Банка аскорбинок",
    "tier": 1,
    "shape": "bottle",
    "color": "#f2c14e"
   },
   {
    "name": "Ртутный градусник",
    "tier": 2,
    "shape": "bar",
    "color": "#d0d8e0"
   },
   {
    "name": "Гипсовая рука",
    "tier": 3,
    "shape": "statue",
    "color": "#e8e4da"
   },
   {
    "name": "Хрустальная ваза",
    "tier": 3,
    "shape": "vase",
    "color": "#cfe8f0"
   },
   {
    "name": "Золотые часы главврача",
    "tier": 4,
    "shape": "watch",
    "color": "#d4af37"
   }
  ],
  "timer": 240,
  "music": "tense",
  "tip": "Пятись к Лифту лицом к Гипсовому. Мигание лампы — его шанс."
 },
 {
  "id": "tc_galaktika",
  "name": "ТЦ «Галактика»",
  "tagline": "Ночная распродажа. Охрана — Сороконог.",
  "story": "Эскалаторы застыли, витрины разбиты, из колонок тихо играет музыка для лифтов. Под прилавками шуршит Сороконог, и только луч фонарика заставляет его отступить.",
  "baseDifficulty": 3,
  "unlockStars": 8,
  "layout": "halls",
  "size": 23,
  "seed": 523,
  "palette": {
   "wall": "#3a3550",
   "floor": "#c8c2b8",
   "ceiling": "#24202e",
   "fog": "#0d0b14",
   "lamp": "#ff8ad8"
  },
  "light": {
   "ambient": 0.22,
   "lamps": 0.45,
   "flicker": 0.15,
   "fog": 0.06
  },
  "props": [
   "shelf",
   "vending",
   "cart",
   "turnstile",
   "bench",
   "boxes"
  ],
  "hazards": [
   "glass",
   "alarm"
  ],
  "monsters": {
   "easy": [
    "crawler"
   ],
   "normal": [
    "crawler"
   ],
   "hard": [
    "crawler",
    "stalker"
   ],
   "nightmare": [
    "crawler",
    "stalker",
    "statue"
   ]
  },
  "lootTiers": [
   3,
   4
  ],
  "themedLoot": [
   {
    "name": "Игрушка из автомата",
    "tier": 2,
    "shape": "toy",
    "color": "#ff7bd5"
   },
   {
    "name": "Смартфон с витрины",
    "tier": 3,
    "shape": "phone",
    "color": "#1e1e2a"
   },
   {
    "name": "Флакон духов",
    "tier": 3,
    "shape": "bottle",
    "color": "#c77dff"
   },
   {
    "name": "Серебряные часы",
    "tier": 4,
    "shape": "watch",
    "color": "#c0c0c0"
   },
   {
    "name": "Золотое кольцо",
    "tier": 5,
    "shape": "coin",
    "color": "#e6c040"
   }
  ],
  "timer": 260,
  "music": "calm",
  "tip": "Свети фонариком прямо на Сороконога — он замедлится."
 },
 {
  "id": "metro_zarechnaya",
  "name": "Станция «Заречная»",
  "tagline": "Последний поезд ушёл. Ты остался.",
  "story": "Станцию закрыли, так и не открыв: мрамор, бронзовые люстры и тьма в тоннелях. Тень появляется там, где темно и кто-то шумит.",
  "baseDifficulty": 3,
  "unlockStars": 10,
  "layout": "tunnels",
  "size": 25,
  "seed": 631,
  "palette": {
   "wall": "#b8a58a",
   "floor": "#4a4a4e",
   "ceiling": "#6b5e4c",
   "fog": "#0a0a0c",
   "lamp": "#ffd9a0"
  },
  "light": {
   "ambient": 0.12,
   "lamps": 0.3,
   "flicker": 0.2,
   "fog": 0.08
  },
  "props": [
   "bench",
   "turnstile",
   "pillar",
   "pipe",
   "vending"
  ],
  "hazards": [
   "dark",
   "alarm"
  ],
  "monsters": {
   "easy": [
    "shade"
   ],
   "normal": [
    "shade"
   ],
   "hard": [
    "shade",
    "crawler"
   ],
   "nightmare": [
    "shade",
    "crawler",
    "listener"
   ]
  },
  "lootTiers": [
   3,
   5
  ],
  "themedLoot": [
   {
    "name": "Жетон метро",
    "tier": 2,
    "shape": "coin",
    "color": "#b08d57"
   },
   {
    "name": "Потерянная сумка",
    "tier": 3,
    "shape": "bag",
    "color": "#5a3a2a"
   },
   {
    "name": "Рация машиниста",
    "tier": 3,
    "shape": "phone",
    "color": "#2f3a2f"
   },
   {
    "name": "Бронзовая статуэтка",
    "tier": 4,
    "shape": "statue",
    "color": "#8c6a3a"
   },
   {
    "name": "Золотой слиток",
    "tier": 5,
    "shape": "bar",
    "color": "#e0b030"
   }
  ],
  "timer": 270,
  "music": "eerie",
  "tip": "Тень боится света. Держись под лампами и не шуми в темноте."
 },
 {
  "id": "akvapark_laguna",
  "name": "Аквапарк «Лагуна»",
  "tagline": "Горки высохли. Лужи — нет.",
  "story": "Бассейны давно спустили, но в чашах стоит чёрная вода, а горки скрипят от сквозняка. Каждый всплеск слышит Слухач, а Нюхач идёт по мокрым следам.",
  "baseDifficulty": 4,
  "unlockStars": 12,
  "layout": "halls",
  "size": 27,
  "seed": 743,
  "palette": {
   "wall": "#4fa3b5",
   "floor": "#2f6f7c",
   "ceiling": "#1c3c44",
   "fog": "#08181c",
   "lamp": "#b8fff4"
  },
  "light": {
   "ambient": 0.25,
   "lamps": 0.5,
   "flicker": 0.2,
   "fog": 0.09
  },
  "props": [
   "slide",
   "bench",
   "locker",
   "barrel",
   "pillar"
  ],
  "hazards": [
   "water",
   "glass"
  ],
  "monsters": {
   "easy": [
    "listener"
   ],
   "normal": [
    "listener",
    "hound"
   ],
   "hard": [
    "listener",
    "hound",
    "shade"
   ],
   "nightmare": [
    "listener",
    "listener",
    "hound",
    "shade"
   ]
  },
  "lootTiers": [
   3,
   5
  ],
  "themedLoot": [
   {
    "name": "Резиновая уточка",
    "tier": 2,
    "shape": "toy",
    "color": "#ffd23f"
   },
   {
    "name": "Телефон в аквачехле",
    "tier": 3,
    "shape": "phone",
    "color": "#2a6f9a"
   },
   {
    "name": "Кубок пловца",
    "tier": 4,
    "shape": "cup",
    "color": "#c0c0c0"
   },
   {
    "name": "Водонепроницаемые часы",
    "tier": 4,
    "shape": "watch",
    "color": "#1f4f6a"
   },
   {
    "name": "Жемчужина",
    "tier": 5,
    "shape": "sphere",
    "color": "#f3efe6"
   }
  ],
  "timer": 290,
  "music": "water",
  "tip": "Лужи громкие и тормозят. Рядом Слухач — обходи воду по бортику."
 },
 {
  "id": "zavod_flooded",
  "name": "Затопленный завод",
  "tagline": "План перевыполнен. Рабочих не осталось.",
  "story": "Нижние цеха ушли под воду, трубы капают, а сирена ночной смены иногда включается сама. Сторож всё ещё на посту, а по трубам ползает Сороконог.",
  "baseDifficulty": 4,
  "unlockStars": 15,
  "layout": "tunnels",
  "size": 29,
  "seed": 857,
  "palette": {
   "wall": "#6b5a48",
   "floor": "#3a3a33",
   "ceiling": "#2a2622",
   "fog": "#12100c",
   "lamp": "#ff9a3c"
  },
  "light": {
   "ambient": 0.12,
   "lamps": 0.3,
   "flicker": 0.25,
   "fog": 0.1
  },
  "props": [
   "pipe",
   "barrel",
   "crate",
   "cart",
   "shelf"
  ],
  "hazards": [
   "water",
   "dark",
   "alarm"
  ],
  "monsters": {
   "easy": [
    "stalker"
   ],
   "normal": [
    "stalker",
    "crawler"
   ],
   "hard": [
    "stalker",
    "crawler",
    "shade"
   ],
   "nightmare": [
    "stalker",
    "crawler",
    "crawler",
    "shade"
   ]
  },
  "lootTiers": [
   4,
   5
  ],
  "themedLoot": [
   {
    "name": "Медная катушка",
    "tier": 3,
    "shape": "can",
    "color": "#b87333"
   },
   {
    "name": "Значок «Ударник труда»",
    "tier": 4,
    "shape": "coin",
    "color": "#c8c8c8"
   },
   {
    "name": "Наградные часы директора",
    "tier": 4,
    "shape": "watch",
    "color": "#b8a060"
   },
   {
    "name": "Золотая модель трактора",
    "tier": 5,
    "shape": "statue",
    "color": "#d4a017"
   },
   {
    "name": "Технический алмаз",
    "tier": 6,
    "shape": "gem",
    "color": "#e0f4ff"
   }
  ],
  "timer": 300,
  "music": "industrial",
  "tip": "Красные зоны включают сирену. Обходи их, даже когда спешишь."
 },
 {
  "id": "bunker_obekt7",
  "name": "Бункер «Объект-7»",
  "tagline": "Объект засекречен. Теперь ты тоже.",
  "story": "Под старым Домом культуры — бетонные коридоры, гермодвери и аварийные лампы. Гипсовый замер в тёмных отсеках, а Тень ждёт, когда ты зашумишь.",
  "baseDifficulty": 5,
  "unlockStars": 17,
  "layout": "maze",
  "size": 31,
  "seed": 911,
  "palette": {
   "wall": "#5c6b4a",
   "floor": "#3b3f38",
   "ceiling": "#2c302a",
   "fog": "#070906",
   "lamp": "#d7f0c0"
  },
  "light": {
   "ambient": 0.08,
   "lamps": 0.25,
   "flicker": 0.3,
   "fog": 0.08
  },
  "props": [
   "locker",
   "crate",
   "bed",
   "pipe",
   "desk"
  ],
  "hazards": [
   "dark",
   "doors",
   "alarm"
  ],
  "monsters": {
   "easy": [
    "statue"
   ],
   "normal": [
    "statue",
    "shade"
   ],
   "hard": [
    "statue",
    "shade",
    "hound"
   ],
   "nightmare": [
    "statue",
    "statue",
    "shade",
    "hound"
   ]
  },
  "lootTiers": [
   4,
   6
  ],
  "themedLoot": [
   {
    "name": "Аккумулятор генератора",
    "tier": 3,
    "shape": "battery",
    "color": "#3a3a3a"
   },
   {
    "name": "Серебряный портсигар",
    "tier": 4,
    "shape": "box",
    "color": "#c0c0c0"
   },
   {
    "name": "Секретная папка",
    "tier": 4,
    "shape": "book",
    "color": "#a83232"
   },
   {
    "name": "Золотые монеты",
    "tier": 5,
    "shape": "coin",
    "color": "#e1b530"
   },
   {
    "name": "Ядро «Объекта-7»",
    "tier": 6,
    "shape": "sphere",
    "color": "#7dff8a"
   }
  ],
  "timer": 330,
  "music": "tense",
  "tip": "В темноте Гипсового не видно. Свети вперёд и держись рядом с ботами."
 },
 {
  "id": "nii_gorizont",
  "name": "НИИ «Горизонт»",
  "tagline": "Здесь изучали то, что теперь изучает тебя.",
  "story": "Стерильные лаборатории, архив с грифом «секретно» и хранилище вещей, которых не бывает. Учёные давно ушли, а их подопытные остались.",
  "baseDifficulty": 5,
  "unlockStars": 20,
  "layout": "mixed",
  "size": 33,
  "seed": 1013,
  "palette": {
   "wall": "#c9cfd6",
   "floor": "#7d8794",
   "ceiling": "#e6eaee",
   "fog": "#0b0f1a",
   "lamp": "#9fc3ff"
  },
  "light": {
   "ambient": 0.15,
   "lamps": 0.5,
   "flicker": 0.5,
   "fog": 0.07
  },
  "props": [
   "desk",
   "cabinet",
   "shelf",
   "tv",
   "crate"
  ],
  "hazards": [
   "flicker",
   "glass",
   "alarm"
  ],
  "monsters": {
   "easy": [
    "listener"
   ],
   "normal": [
    "listener",
    "statue"
   ],
   "hard": [
    "listener",
    "statue",
    "crawler"
   ],
   "nightmare": [
    "listener",
    "statue",
    "crawler",
    "shade"
   ]
  },
  "lootTiers": [
   5,
   6
  ],
  "themedLoot": [
   {
    "name": "Пробирка с образцом",
    "tier": 4,
    "shape": "bottle",
    "color": "#7dffb0"
   },
   {
    "name": "Жёсткий диск «Горизонт»",
    "tier": 4,
    "shape": "disk",
    "color": "#8aa0b8"
   },
   {
    "name": "Золотой микрочип",
    "tier": 5,
    "shape": "bar",
    "color": "#e3b341"
   },
   {
    "name": "Синтетический алмаз",
    "tier": 6,
    "shape": "gem",
    "color": "#bfefff"
   },
   {
    "name": "Метеоритная корона",
    "tier": 6,
    "shape": "crown",
    "color": "#6a5acd"
   }
  ],
  "timer": 360,
  "music": "eerie",
  "tip": "Рюкзак мал, а до Лифта далеко: бери только самое дорогое."
 }
];
export const DIFFS = [ { "id": "easy", "name": "Лёгкий", "tierShift": -1, "valueMult": 0.85, "quotaMult": 0.9, "monsterSpeed": 0.85, "hearing": 0.7, "sight": 0.8, "timerMult": 1.25, "xpMult": 0.7, "unlock": "none", "activity": 0.85, "findChance": 0.2 }, { "id": "normal", "name": "Нормальный", "tierShift": 0, "valueMult": 1, "quotaMult": 1, "monsterSpeed": 1, "hearing": 1, "sight": 1, "timerMult": 1, "xpMult": 1, "unlock": "none", "activity": 1, "findChance": 0.35 }, { "id": "hard", "name": "Сложный", "tierShift": 1, "valueMult": 1.15, "quotaMult": 0.85, "monsterSpeed": 1.2, "hearing": 1.25, "sight": 1.15, "timerMult": 0.85, "xpMult": 1.3, "unlock": "star_normal", "activity": 1.2, "findChance": 0.5 }, { "id": "nightmare", "name": "Кошмар", "tierShift": 2, "valueMult": 1.3, "quotaMult": 0.7, "monsterSpeed": 1.38, "hearing": 1.5, "sight": 1.3, "timerMult": 0.7, "xpMult": 1.6, "unlock": "star_hard", "activity": 1.4, "findChance": 0.65 } ];
export const RUN = { "lootPerCell": 0.06, "quotaShare": 0.3, "deathKeep": 0.5, "escapeBonus": 0.2, "huntSeconds": 60, "slots": 4, "botMult": [ 1.6, 1.35, 1.15, 1, 0.85, 0.75 ] };
export const XP = { "perCoin": 1, "levels": [ 0, 100, 600, 1600, 3400, 6100, 9600, 14500, 20000, 27000, 35500, 45000, 56500, 69500, 83500, 100000, 118000, 137000, 159000, 182000, 208000, 235000, 265000, 297000, 331000, 367000, 406000, 447000, 490000, 536000 ], "levelReward": { "coins": 150, "crystalsEvery5": 5 } };
export const LOOT = [
 {
  "tier": 1,
  "name": "Хлам",
  "items": [
   {
    "id": "can_crushed",
    "name": "Мятая банка",
    "value": 5,
    "weight": 1,
    "shape": "can",
    "color": "#9aa3ad"
   },
   {
    "id": "bottle_empty",
    "name": "Пустая бутылка",
    "value": 6,
    "weight": 1,
    "shape": "bottle",
    "color": "#7fb89a"
   },
   {
    "id": "battery_old",
    "name": "Старая батарейка",
    "value": 7,
    "weight": 1,
    "shape": "battery",
    "color": "#c9b458"
   },
   {
    "id": "book_torn",
    "name": "Рваная книжка",
    "value": 8,
    "weight": 1,
    "shape": "book",
    "color": "#a0785a"
   },
   {
    "id": "toy_duck",
    "name": "Резиновая уточка",
    "value": 10,
    "weight": 1,
    "shape": "toy",
    "color": "#f2d04b"
   },
   {
    "id": "box_junk",
    "name": "Коробка с хламом",
    "value": 12,
    "weight": 2,
    "shape": "box",
    "color": "#b08a5e"
   }
  ]
 },
 {
  "tier": 2,
  "name": "Барахло",
  "items": [
   {
    "id": "cup_kitty",
    "name": "Кружка с котиком",
    "value": 12,
    "weight": 1,
    "shape": "cup",
    "color": "#e8e2d6"
   },
   {
    "id": "disk_old",
    "name": "Старый диск",
    "value": 14,
    "weight": 1,
    "shape": "disk",
    "color": "#c0c8d8"
   },
   {
    "id": "watch_alarm",
    "name": "Будильник",
    "value": 15,
    "weight": 1,
    "shape": "watch",
    "color": "#d9534f"
   },
   {
    "id": "phone_button",
    "name": "Кнопочный телефон",
    "value": 17,
    "weight": 1,
    "shape": "phone",
    "color": "#5a6270"
   },
   {
    "id": "toy_robot",
    "name": "Заводной робот",
    "value": 20,
    "weight": 2,
    "shape": "toy",
    "color": "#8fa3b8"
   },
   {
    "id": "bag_stuff",
    "name": "Сумка с вещами",
    "value": 24,
    "weight": 3,
    "shape": "bag",
    "color": "#6b7f4f"
   }
  ]
 },
 {
  "tier": 3,
  "name": "Ценности",
  "items": [
   {
    "id": "book_comic",
    "name": "Редкий комикс",
    "value": 24,
    "weight": 1,
    "shape": "book",
    "color": "#e0533d"
   },
   {
    "id": "disk_game",
    "name": "Игровой картридж",
    "value": 27,
    "weight": 1,
    "shape": "disk",
    "color": "#4a4f9e"
   },
   {
    "id": "phone_smart",
    "name": "Смартфон",
    "value": 30,
    "weight": 1,
    "shape": "phone",
    "color": "#2b2f38"
   },
   {
    "id": "watch_wrist",
    "name": "Наручные часы",
    "value": 34,
    "weight": 1,
    "shape": "watch",
    "color": "#b9c2cc"
   },
   {
    "id": "box_music",
    "name": "Музыкальная шкатулка",
    "value": 38,
    "weight": 2,
    "shape": "box",
    "color": "#a2553a"
   },
   {
    "id": "statue_bronze",
    "name": "Бронзовая статуэтка",
    "value": 45,
    "weight": 3,
    "shape": "statue",
    "color": "#b07a3f"
   }
  ]
 },
 {
  "tier": 4,
  "name": "Серебро",
  "items": [
   {
    "id": "coin_silver",
    "name": "Серебряная монета",
    "value": 42,
    "weight": 1,
    "shape": "coin",
    "color": "#d6dbe0"
   },
   {
    "id": "watch_pocket",
    "name": "Карманные часы",
    "value": 48,
    "weight": 1,
    "shape": "watch",
    "color": "#c8ccd2"
   },
   {
    "id": "cup_silver",
    "name": "Серебряный кубок",
    "value": 52,
    "weight": 2,
    "shape": "cup",
    "color": "#cfd6dd"
   },
   {
    "id": "sphere_glass",
    "name": "Хрустальный шар",
    "value": 58,
    "weight": 2,
    "shape": "sphere",
    "color": "#bfe6f5"
   },
   {
    "id": "vase_china",
    "name": "Фарфоровая ваза",
    "value": 65,
    "weight": 3,
    "shape": "vase",
    "color": "#8fb4e3"
   },
   {
    "id": "statue_marble",
    "name": "Мраморный бюст",
    "value": 75,
    "weight": 3,
    "shape": "statue",
    "color": "#eeeae2"
   }
  ]
 },
 {
  "tier": 5,
  "name": "Золото",
  "items": [
   {
    "id": "coin_gold",
    "name": "Золотая монета",
    "value": 75,
    "weight": 1,
    "shape": "coin",
    "color": "#f5c542"
   },
   {
    "id": "watch_gold",
    "name": "Золотые часы",
    "value": 85,
    "weight": 1,
    "shape": "watch",
    "color": "#e8b830"
   },
   {
    "id": "cup_gold",
    "name": "Золотой кубок",
    "value": 95,
    "weight": 2,
    "shape": "cup",
    "color": "#f0c040"
   },
   {
    "id": "egg_gold",
    "name": "Золотое яйцо",
    "value": 105,
    "weight": 2,
    "shape": "sphere",
    "color": "#f7d154"
   },
   {
    "id": "bar_gold",
    "name": "Золотой слиток",
    "value": 120,
    "weight": 3,
    "shape": "bar",
    "color": "#e6b422"
   },
   {
    "id": "statue_idol",
    "name": "Золотой идол",
    "value": 140,
    "weight": 3,
    "shape": "statue",
    "color": "#d9a520"
   }
  ]
 },
 {
  "tier": 6,
  "name": "Бриллианты и артефакты",
  "items": [
   {
    "id": "gem_diamond",
    "name": "Бриллиант",
    "value": 140,
    "weight": 1,
    "shape": "gem",
    "color": "#bff4ff"
   },
   {
    "id": "gem_ruby",
    "name": "Рубин «Сердце ночи»",
    "value": 160,
    "weight": 1,
    "shape": "gem",
    "color": "#e0115f"
   },
   {
    "id": "crown_royal",
    "name": "Королевская корона",
    "value": 180,
    "weight": 2,
    "shape": "crown",
    "color": "#ffd34d"
   },
   {
    "id": "orb_moon",
    "name": "Лунная сфера",
    "value": 200,
    "weight": 2,
    "shape": "sphere",
    "color": "#b8a9ff"
   },
   {
    "id": "bag_gems",
    "name": "Мешочек самоцветов",
    "value": 230,
    "weight": 2,
    "shape": "bag",
    "color": "#7d4fd1"
   },
   {
    "id": "totem_old",
    "name": "Древний тотем",
    "value": 270,
    "weight": 3,
    "shape": "statue",
    "color": "#3fd1b0"
   }
  ]
 }
];
export const CHESTS = [
 {
  "id": "common",
  "name": "Обычный сундук",
  "price": {
   "coins": 150
  },
  "free": "every_4h",
  "odds": {
   "common": 80,
   "rare": 17,
   "epic": 3,
   "legendary": 0,
   "diamond": 0
  },
  "pity": null
 },
 {
  "id": "rare",
  "name": "Редкий сундук",
  "price": {
   "coins": 600
  },
  "free": null,
  "odds": {
   "common": 40,
   "rare": 45,
   "epic": 13,
   "legendary": 2,
   "diamond": 0
  },
  "pity": {
   "rarity": "epic",
   "every": 8
  }
 },
 {
  "id": "epic",
  "name": "Эпический сундук",
  "price": {
   "coins": 2000
  },
  "free": null,
  "odds": {
   "common": 0,
   "rare": 50,
   "epic": 42,
   "legendary": 8,
   "diamond": 0
  },
  "pity": {
   "rarity": "legendary",
   "every": 12
  }
 },
 {
  "id": "legendary",
  "name": "Легендарный сундук",
  "price": {
   "coins": 6000
  },
  "free": null,
  "odds": {
   "common": 0,
   "rare": 0,
   "epic": 69,
   "legendary": 30,
   "diamond": 1
  },
  "pity": {
   "rarity": "legendary",
   "every": 4
  }
 },
 {
  "id": "diamond",
  "name": "Бриллиантовый сундук",
  "price": {
   "crystals": 100
  },
  "free": null,
  "odds": {
   "common": 0,
   "rare": 0,
   "epic": 0,
   "legendary": 70,
   "diamond": 30
  },
  "pity": {
   "rarity": "diamond",
   "every": 4
  },
  "ownOnly": [
   "legendary"
  ]
 }
];
export const DUPES = { "common": 30, "rare": 80, "epic": 200, "legendary": 500, "diamond": 1500 };
export const CHARS = [
 {
  "id": "cat_smoky",
  "name": "Котик Дымок",
  "species": "cat",
  "rarity": "common",
  "finish": "matte",
  "colors": {
   "body": "#8a8f99",
   "belly": "#d9dbe0",
   "accent": "#f2a0b0"
  },
  "perks": [
   {
    "type": "quiet",
    "value": 0.03
   }
  ],
  "desc": "Первый напарник. Мягкие лапки — тихие шаги."
 },
 {
  "id": "bunny_pushok",
  "name": "Зайка Пушок",
  "species": "bunny",
  "rarity": "common",
  "finish": "matte",
  "colors": {
   "body": "#f2f0ea",
   "belly": "#ffffff",
   "accent": "#f7a8c0"
  },
  "perks": [
   {
    "type": "speed",
    "value": 0.03
   }
  ],
  "desc": "Пушистый и шустрый, первым добегает до лифта."
 },
 {
  "id": "bear_toptyzhka",
  "name": "Мишка Топтыжка",
  "species": "bear",
  "rarity": "common",
  "finish": "matte",
  "colors": {
   "body": "#8b5a3c",
   "belly": "#d9b48f",
   "accent": "#3b2a20"
  },
  "perks": [
   {
    "type": "stamina",
    "value": 0.05
   }
  ],
  "desc": "Топает громко, зато бегает долго."
 },
 {
  "id": "frog_kvaks",
  "name": "Лягушонок Квакс",
  "species": "frog",
  "rarity": "common",
  "finish": "matte",
  "colors": {
   "body": "#6cbf4f",
   "belly": "#e4f2a8",
   "accent": "#f26d5b"
  },
  "perks": [
   {
    "type": "quiet",
    "value": 0.04
   }
  ],
  "desc": "Умеет сидеть тихо, как в ночном болоте."
 },
 {
  "id": "mouse_piskla",
  "name": "Мышонок Пискля",
  "species": "mouse",
  "rarity": "common",
  "finish": "matte",
  "colors": {
   "body": "#b8b2a7",
   "belly": "#efe6da",
   "accent": "#f5a3a3"
  },
  "perks": [
   {
    "type": "light",
    "value": 0.05
   }
  ],
  "desc": "Бережёт батарейку фонарика, как кусочек сыра."
 },
 {
  "id": "duck_kryak",
  "name": "Утёнок Кряк",
  "species": "duck",
  "rarity": "common",
  "finish": "matte",
  "colors": {
   "body": "#ffd84a",
   "belly": "#fff3b0",
   "accent": "#ff9a2e"
  },
  "perks": [
   {
    "type": "loot",
    "value": 0.03
   }
  ],
  "desc": "Находит блестяшки там, где никто не смотрит."
 },
 {
  "id": "penguin_tapok",
  "name": "Пингвинчик Тапок",
  "species": "penguin",
  "rarity": "common",
  "finish": "matte",
  "colors": {
   "body": "#2e3440",
   "belly": "#f5f5f5",
   "accent": "#ffb02e"
  },
  "perks": [
   {
    "type": "stamina",
    "value": 0.04
   }
  ],
  "desc": "Скользит по коридорам без одышки."
 },
 {
  "id": "raccoon_shurshik",
  "name": "Енотик Шуршик",
  "species": "raccoon",
  "rarity": "common",
  "finish": "matte",
  "colors": {
   "body": "#7d7f86",
   "belly": "#d8d8d8",
   "accent": "#2b2b2f"
  },
  "perks": [
   {
    "type": "sense",
    "value": 4
   }
  ],
  "desc": "Чует монстра за стенкой в 4 метрах."
 },
 {
  "id": "fox_ryzhik",
  "name": "Лисёнок Рыжик",
  "species": "fox",
  "rarity": "rare",
  "finish": "glossy",
  "colors": {
   "body": "#f07a2a",
   "belly": "#fff1e0",
   "accent": "#2b1d14"
  },
  "perks": [
   {
    "type": "speed",
    "value": 0.06
   }
  ],
  "desc": "Рыжая молния тёмных коридоров."
 },
 {
  "id": "capybara_zhora",
  "name": "Капибара Жора",
  "species": "capybara",
  "rarity": "rare",
  "finish": "glossy",
  "colors": {
   "body": "#a9774a",
   "belly": "#d9b48a",
   "accent": "#5c3b22"
  },
  "perks": [
   {
    "type": "quiet",
    "value": 0.07
   }
  ],
  "desc": "Невозмутим. Даже монстр его не слышит."
 },
 {
  "id": "panda_bambuk",
  "name": "Панда Бамбук",
  "species": "panda",
  "rarity": "rare",
  "finish": "glossy",
  "colors": {
   "body": "#f4f4f4",
   "belly": "#ffffff",
   "accent": "#1f1f24"
  },
  "perks": [
   {
    "type": "stamina",
    "value": 0.08
   }
  ],
  "desc": "Жуёт бамбук и бегает без устали."
 },
 {
  "id": "axolotl_bulya",
  "name": "Аксолотль Буля",
  "species": "axolotl",
  "rarity": "rare",
  "finish": "glossy",
  "colors": {
   "body": "#ff9ec7",
   "belly": "#ffe0ef",
   "accent": "#d9467f"
  },
  "perks": [
   {
    "type": "light",
    "value": 0.08
   }
  ],
  "desc": "Улыбается в темноте, фонарик светит дольше."
 },
 {
  "id": "cat_marsik",
  "name": "Котик Марсик",
  "species": "cat",
  "rarity": "rare",
  "finish": "glossy",
  "colors": {
   "body": "#f39a3b",
   "belly": "#fff0dc",
   "accent": "#6b3a1e"
  },
  "perks": [
   {
    "type": "sense",
    "value": 6
   }
  ],
  "desc": "Ушки-локаторы: видит монстра за 6 метров."
 },
 {
  "id": "bunny_morkovka",
  "name": "Зайка Морковка",
  "species": "bunny",
  "rarity": "rare",
  "finish": "glossy",
  "colors": {
   "body": "#f5e6c8",
   "belly": "#fffaf0",
   "accent": "#ff7a2f"
  },
  "perks": [
   {
    "type": "loot",
    "value": 0.05
   }
  ],
  "desc": "Знает цену каждой морковке и монетке."
 },
 {
  "id": "raccoon_bandit",
  "name": "Енот Бандит",
  "species": "raccoon",
  "rarity": "epic",
  "finish": "metal",
  "colors": {
   "body": "#6e7480",
   "belly": "#c9ccd2",
   "accent": "#1a1c22"
  },
  "perks": [
   {
    "type": "loot",
    "value": 0.08
   }
  ],
  "desc": "Профи. Добыча в его лапах дороже."
 },
 {
  "id": "bear_bronya",
  "name": "Мишка Броня",
  "species": "bear",
  "rarity": "epic",
  "finish": "metal",
  "colors": {
   "body": "#7a8a99",
   "belly": "#b8c4cf",
   "accent": "#3d4a57"
  },
  "perks": [
   {
    "type": "stamina",
    "value": 0.11
   }
  ],
  "desc": "Железный мишка с железной выносливостью."
 },
 {
  "id": "fox_iskra",
  "name": "Лиса Искра",
  "species": "fox",
  "rarity": "epic",
  "finish": "metal",
  "colors": {
   "body": "#e0662a",
   "belly": "#f5d6b8",
   "accent": "#ffd24a"
  },
  "perks": [
   {
    "type": "speed",
    "value": 0.09
   }
  ],
  "desc": "Быстрее искры, тише шороха."
 },
 {
  "id": "penguin_frak",
  "name": "Пингвин Фрак",
  "species": "penguin",
  "rarity": "epic",
  "finish": "metal",
  "colors": {
   "body": "#2a3140",
   "belly": "#e8ecf2",
   "accent": "#c0c6d0"
  },
  "perks": [
   {
    "type": "quiet",
    "value": 0.1
   }
  ],
  "desc": "Джентльмен: ходит бесшумно, как на балу."
 },
 {
  "id": "frog_lokator",
  "name": "Лягушка Локатор",
  "species": "frog",
  "rarity": "epic",
  "finish": "glossy",
  "colors": {
   "body": "#3fa86b",
   "belly": "#c7ecd2",
   "accent": "#9be7ff"
  },
  "perks": [
   {
    "type": "sense",
    "value": 8
   }
  ],
  "desc": "Антенна на макушке ловит монстра за 8 м."
 },
 {
  "id": "panda_polnoch",
  "name": "Панда Полночь",
  "species": "panda",
  "rarity": "legendary",
  "finish": "glow",
  "colors": {
   "body": "#2b2d42",
   "belly": "#8d99ae",
   "accent": "#7df9ff"
  },
  "perks": [
   {
    "type": "quiet",
    "value": 0.13
   }
  ],
  "desc": "Сливается с ночью — светятся только глаза."
 },
 {
  "id": "capybara_baron",
  "name": "Капибара Барон",
  "species": "capybara",
  "rarity": "legendary",
  "finish": "metal",
  "colors": {
   "body": "#c9a227",
   "belly": "#f3e3a1",
   "accent": "#7a5c12"
  },
  "perks": [
   {
    "type": "slots",
    "value": 1
   }
  ],
  "desc": "Важный барон с рюкзаком побольше."
 },
 {
  "id": "mouse_ten",
  "name": "Мышь Тень",
  "species": "mouse",
  "rarity": "legendary",
  "finish": "glow",
  "colors": {
   "body": "#4b3f72",
   "belly": "#9a8fc7",
   "accent": "#c77dff"
  },
  "perks": [
   {
    "type": "speed",
    "value": 0.12
   }
  ],
  "desc": "Мелькнула — и нет её."
 },
 {
  "id": "duck_zolotko",
  "name": "Утка Золотко",
  "species": "duck",
  "rarity": "legendary",
  "finish": "metal",
  "colors": {
   "body": "#ffcc33",
   "belly": "#fff2b3",
   "accent": "#ff8c1a"
  },
  "perks": [
   {
    "type": "loot",
    "value": 0.12
   }
  ],
  "desc": "Всё, к чему она прикасается, дорожает."
 },
 {
  "id": "robocat_boltik",
  "name": "Робокот Болтик",
  "species": "robot",
  "rarity": "legendary",
  "finish": "metal",
  "colors": {
   "body": "#aab4c0",
   "belly": "#5d6b7a",
   "accent": "#3ff0ff",
   "eye": "#3ff0ff"
  },
  "perks": [
   {
    "type": "light",
    "value": 0.14
   },
   {
    "type": "sense",
    "value": 6
   }
  ],
  "desc": "Железный котик из будущего: фонарик на батарейке-реакторе, радар в антенне.",
  "only": "diamond"
 },
 {
  "id": "ghost_bu",
  "name": "Призрак Бу",
  "species": "ghost",
  "rarity": "legendary",
  "finish": "ghost",
  "colors": {
   "body": "#e8f0ff",
   "belly": "#ffffff",
   "accent": "#9ad8ff"
  },
  "perks": [
   {
    "type": "quiet",
    "value": 0.14
   },
   {
    "type": "speed",
    "value": 0.04
   }
  ],
  "desc": "Парит над полом, поэтому шагов почти не слышно. Сам немного боится темноты.",
  "only": "diamond"
 },
 {
  "id": "mushroom_muhomor",
  "name": "Грибок Мухомор",
  "species": "mushroom",
  "rarity": "legendary",
  "finish": "glossy",
  "colors": {
   "body": "#f3e6d0",
   "belly": "#fff6e6",
   "accent": "#e8322e"
  },
  "perks": [
   {
    "type": "stamina",
    "value": 0.14
   },
   {
    "type": "loot",
    "value": 0.04
   }
  ],
  "desc": "Неутомимый грибник: долго бегает и замечает всё ценное.",
  "only": "diamond"
 },
 {
  "id": "alien_zelenchik",
  "name": "Пришелец Зелёнчик",
  "species": "alien",
  "rarity": "legendary",
  "finish": "glossy",
  "colors": {
   "body": "#7be36b",
   "belly": "#c3f7b4",
   "accent": "#ff4fd8"
  },
  "perks": [
   {
    "type": "sense",
    "value": 10
   },
   {
    "type": "speed",
    "value": 0.05
   }
  ],
  "desc": "Прилетел изучать заброшки. Антенны ловят монстров сквозь стены.",
  "only": "diamond"
 },
 {
  "id": "pumpkin_jack",
  "name": "Тыквёнок Джек",
  "species": "pumpkin",
  "rarity": "legendary",
  "finish": "glossy",
  "colors": {
   "body": "#3a2a4a",
   "belly": "#5a4470",
   "accent": "#ff8a1f"
  },
  "perks": [
   {
    "type": "light",
    "value": 0.12
   },
   {
    "type": "quiet",
    "value": 0.06
   }
  ],
  "desc": "Светится изнутри, а ходит на цыпочках.",
  "only": "diamond"
 },
 {
  "id": "dragon_almaz",
  "name": "Дракоша Алмаз",
  "species": "dragon",
  "rarity": "diamond",
  "finish": "crystal",
  "colors": {
   "body": "#7fdcff",
   "belly": "#e6fbff",
   "accent": "#b388ff"
  },
  "perks": [
   {
    "type": "quiet",
    "value": 0.18
   },
   {
    "type": "sense",
    "value": 12
   }
  ],
  "desc": "Хрустальный дракон: тише тени, видит сквозь стены."
 },
 {
  "id": "unicorn_raduga",
  "name": "Единорожка Радуга",
  "species": "unicorn",
  "rarity": "diamond",
  "finish": "crystal",
  "colors": {
   "body": "#ffd1f0",
   "belly": "#ffffff",
   "accent": "#8ef0ff"
  },
  "perks": [
   {
    "type": "speed",
    "value": 0.15
   },
   {
    "type": "stamina",
    "value": 0.2
   }
  ],
  "desc": "Мчится по радуге и совсем не устаёт."
 },
 {
  "id": "axolotl_pearl",
  "name": "Аксолотль Жемчужинка",
  "species": "axolotl",
  "rarity": "diamond",
  "finish": "crystal",
  "colors": {
   "body": "#c9f3ff",
   "belly": "#ffffff",
   "accent": "#ff9ad5"
  },
  "perks": [
   {
    "type": "slots",
    "value": 1
   },
   {
    "type": "quiet",
    "value": 0.1
   }
  ],
  "desc": "Жемчужный рюкзак на +1 слот и мягкая походка."
 },
 {
  "id": "jelly_luna",
  "name": "Медуза Луна",
  "species": "jelly",
  "rarity": "diamond",
  "finish": "crystal",
  "colors": {
   "body": "#c9a8ff",
   "belly": "#f1e6ff",
   "accent": "#7df9ff"
  },
  "perks": [
   {
    "type": "quiet",
    "value": 0.2
   },
   {
    "type": "light",
    "value": 0.12
   }
  ],
  "desc": "Плывёт по воздуху и мягко светится в темноте. Монстры её не слышат.",
  "only": "diamond"
 },
 {
  "id": "phoenix_ugolek",
  "name": "Феникс Уголёк",
  "species": "phoenix",
  "rarity": "diamond",
  "finish": "fire",
  "colors": {
   "body": "#ff5a1f",
   "belly": "#ffd23f",
   "accent": "#ffe27a"
  },
  "perks": [
   {
    "type": "speed",
    "value": 0.14
   },
   {
    "type": "light",
    "value": 0.2
   }
  ],
  "desc": "Огненный птенец: сам себе фонарик и носится быстрее всех.",
  "only": "diamond"
 },
 {
  "id": "cat_kosmos",
  "name": "Котик Космос",
  "species": "cat",
  "rarity": "diamond",
  "finish": "galaxy",
  "colors": {
   "body": "#1d1650",
   "belly": "#3b2a8f",
   "accent": "#ffe27a",
   "eye": "#9ff0ff",
   "spark": "#ffffff"
  },
  "perks": [
   {
    "type": "sense",
    "value": 14
   },
   {
    "type": "loot",
    "value": 0.1
   }
  ],
  "desc": "Шерсть из звёздного неба, вокруг летает своя планета. Видит монстров по звёздам.",
  "only": "diamond"
 },
 {
  "id": "snowman_plombir",
  "name": "Снеговичок Пломбир",
  "species": "snowman",
  "rarity": "diamond",
  "finish": "glossy",
  "colors": {
   "body": "#f4f8ff",
   "belly": "#ffffff",
   "accent": "#e53950",
   "spark": "#dff6ff"
  },
  "perks": [
   {
    "type": "stamina",
    "value": 0.3
   },
   {
    "type": "quiet",
    "value": 0.08
   }
  ],
  "desc": "Холодная голова: никогда не устаёт и не паникует.",
  "only": "diamond"
 },
 {
  "id": "dino_vulkan",
  "name": "Динозаврик Вулкан",
  "species": "dino",
  "rarity": "diamond",
  "finish": "matte",
  "colors": {
   "body": "#6b564e",
   "belly": "#8a6a5c",
   "accent": "#ff6a1f",
   "eye": "#ffd23f"
  },
  "perks": [
   {
    "type": "slots",
    "value": 1
   },
   {
    "type": "speed",
    "value": 0.08
   }
  ],
  "desc": "Каменная шкура в трещинах лавы. Унесёт больше всех и всё равно быстро.",
  "only": "diamond"
 }
];
export const PACKS = [ { "id": "cr25", "stars": 25, "crystals": 25, "tag": "", "best": false }, { "id": "cr100", "stars": 100, "crystals": 100, "tag": "", "best": false }, { "id": "cr525", "stars": 500, "crystals": 525, "tag": "Гарантия", "best": true }, { "id": "cr1100", "stars": 1000, "crystals": 1100, "tag": "+10%", "best": false } ];
export const STARTER = { "id": "starter", "stars": 49, "crystals": 100, "coins": 1000, "chest": "epic", "oneTime": true };
export const DAILY = [ { "day": 1, "coins": 100 }, { "day": 2, "coins": 150 }, { "day": 3, "chest": "common" }, { "day": 4, "coins": 250 }, { "day": 5, "coins": 300 }, { "day": 6, "coins": 400 }, { "day": 7, "crystals": 5, "chest": "rare" } ];
export const QUESTS = [
 {
  "id": "bank500",
  "text": "Вынеси добычи на 500 🪙",
  "kind": "bank",
  "goal": 500,
  "reward": {
   "coins": 100
  }
 },
 {
  "id": "bank2000",
  "text": "Вынеси добычи на 2000 🪙",
  "kind": "bank",
  "goal": 2000,
  "reward": {
   "coins": 250
  }
 },
 {
  "id": "escape3",
  "text": "Уедь на лифте 3 раза",
  "kind": "escape",
  "goal": 3,
  "reward": {
   "coins": 150
  }
 },
 {
  "id": "runs5",
  "text": "Сыграй 5 вылазок",
  "kind": "runs",
  "goal": 5,
  "reward": {
   "coins": 150
  }
 },
 {
  "id": "items20",
  "text": "Подбери 20 предметов",
  "kind": "items",
  "goal": 20,
  "reward": {
   "coins": 100
  }
 },
 {
  "id": "items50",
  "text": "Подбери 50 предметов",
  "kind": "items",
  "goal": 50,
  "reward": {
   "coins": 200
  }
 },
 {
  "id": "sneak60",
  "text": "Крадись 60 секунд",
  "kind": "sneak",
  "goal": 60,
  "reward": {
   "coins": 100
  }
 },
 {
  "id": "stars3",
  "text": "Заработай 3 звезды",
  "kind": "stars",
  "goal": 3,
  "reward": {
   "coins": 200
  }
 },
 {
  "id": "bots3",
  "text": "Сыграй 3 вылазки с ботами",
  "kind": "bots",
  "goal": 3,
  "reward": {
   "coins": 120
  }
 },
 {
  "id": "solo2",
  "text": "Сыграй 2 вылазки в одиночку",
  "kind": "solo",
  "goal": 2,
  "reward": {
   "coins": 200
  }
 },
 {
  "id": "hard2",
  "text": "Сыграй 2 вылазки на Сложном или Кошмаре",
  "kind": "hard",
  "goal": 2,
  "reward": {
   "coins": 250
  }
 },
 {
  "id": "chest3",
  "text": "Открой 3 сундука",
  "kind": "chest",
  "goal": 3,
  "reward": {
   "coins": 100
  }
 }
];
export const REF = { "inviter": { "crystals": 10, "coins": 300 }, "friend": { "coins": 300 } };
export const CHANNEL_BONUS = { "crystals": 5, "coins": 200 };
export const TEXTS = {
 "tips": [
  "Бег — громко. Присядь, и тебя почти не слышно.",
  "Слухач слепой, но слышит каждый шаг. Крадись.",
  "Гипсовый двигается, только когда ты не смотришь.",
  "Сороконог боится света. Держи фонарик наготове.",
  "Тень выходит из темноты. Держись поближе к свету.",
  "Нюхач идёт по твоему запаху. Не стой на месте.",
  "Сторож видит тебя. Не попадайся ему на глаза.",
  "Боты помогают таскать лут, но шумят. Выбирай с умом.",
  "Пойманный бот кричит. И этот крик слышно далеко.",
  "Один в заброшке страшнее, зато награда больше.",
  "Лут считается, только когда ты донёс его до лифта.",
  "Последние 60 секунд — ОХОТА. Будь поближе к лифту.",
  "Следи за таймером: лифт ждёт не вечно.",
  "Запомни, где лифт. На ОХОТЕ искать будет некогда.",
  "Сначала донеси, что нашёл. Потом иди за новым.",
  "Режим «Голос»: монстр слышит тебя через микрофон.",
  "Звук с микрофона обрабатывается только на телефоне.",
  "Кошмар — самый дорогой лут и самый страшный забег.",
  "Хлам — тоже лут. Но золото и бриллианты лучше.",
  "Чем ты тише, тем дольше живёшь. Простая математика.",
  "Услышал шаги? Замри. Иногда это лучший план.",
  "Монстр пришёл на шум? Уходи тихо, а не бегом.",
  "Фонарик — твой друг. Особенно против Сороконога.",
  "Заходи каждый день: тебя ждёт награда.",
  "Шансы выпадения в каждом сундуке открыты. Смотри до открытия.",
  "Спрячься в шкаф, бак или под стол — но не дольше 20 секунд.",
  "Монстр видел, куда ты залез? Вылезай и беги, он проверит.",
  "Бриллиантовые герои убегают от любого монстра рывком."
 ],
 "death": [
  "Ты был слишком громким.",
  "Тсс… надо было раньше.",
  "Слухач благодарит за шум.",
  "Надо было смотреть на него.",
  "Фонарик был бы кстати.",
  "Темнота тебя запомнила.",
  "Нюхач шёл по твоему следу.",
  "Сторож тебя увидел.",
  "Лут остался тут. И ты тоже.",
  "Минус один зверёк.",
  "Это был не напарник.",
  "Крик засчитан. Монстром.",
  "Обнимашки не по плану.",
  "Ты слишком вкусно пахнешь.",
  "Тихий час. Для тебя — вечный.",
  "Заброшка выиграла этот раунд.",
  "Твой топот слышали все.",
  "В следующий раз — на цыпочках.",
  "Кажется, кто-то чихнул.",
  "Он тоже любит котиков. Очень."
 ],
 "escape": [
  "Ты выбрался! Сердце, успокойся.",
  "Двери закрылись. Ты жив!",
  "Заброшка тебя не удержала.",
  "Тихо пришёл, тихо ушёл.",
  "Монстр даже не понял.",
  "Лут твой. Колени дрожат.",
  "Минус страх, плюс лут.",
  "Мастер тишины 🤫",
  "Успел! Еле-еле.",
  "Сегодня ты не ужин.",
  "Ниндзя одобряет.",
  "Ещё разок? Только тише."
 ],
 "shouts": [
  "Я нашёл!",
  "Бежим!!!",
  "Он здесь!!",
  "Тут золото!",
  "Тише ты!",
  "Лифт там!",
  "Я боюсь…",
  "Помогите!!!",
  "Не бросай меня!",
  "АААААА!",
  "Ой, уронил…",
  "Тсс… слышишь?",
  "Чур, это моё!",
  "Беги к лифту!",
  "Тяжёлое…"
 ],
 "share": [
  "🤫 Я выбрался из заброшки «{map}»!\nОценка: {stars} · лут: {coins} 🪙\nМонстр был в двух шагах 😵\n\nСможешь тише? 👉 {link}",
  "Меня чуть не поймали в «{map}» 😱\nНо я дотащил до лифта {coins} 🪙 ({stars})\n\nПобей мой результат. Только не шуми 🤫\n{link}",
  "НЕ ШУМИ! 🔦\nКарта: {map}\nОценка: {stars}\nУнёс: {coins} 🪙\n\nСпорим, ты закричишь раньше? 😏 {link}"
 ],
 "invite": [
  "Го со мной в заброшку? 🔦\nЭто хоррор прямо в Телеграме: крадёшься, собираешь лут, а монстр слышит каждый шаг 🤫\nНичего качать не надо 👉 {link}",
  "Мне нужен напарник, который НЕ орёт 😅\nЗалетай в «НЕ ШУМИ!», проверим, кто дольше продержится 👉 {link}",
  "Спорим, ты закричишь на первом же монстре? 😏\nДокажи, что нет 👉 {link}"
 ],
 "story": [
  "Выбрался из «{map}» с лутом на {coins} 🪙 Монстр слышит каждый шаг… а ты сможешь тише? 🤫",
  "{stars} на карте «{map}» 😵 Сердце до сих пор колотится. Играй в Телеграме: НЕ ШУМИ!",
  "Меня чуть не поймали… но я успел к лифту 🛗 Жми на ссылку и попробуй сам. Только тихо 🤫"
 ]
};
export const RARITIES = ["common", "rare", "epic", "legendary", "diamond"];
