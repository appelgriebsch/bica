import type {
  CefrLevel,
  GrammarDrillMetadata,
  LessonMetadata,
  LevelMetadata,
  RadioBulletinMetadata,
  ReadingPieceMetadata,
  ServiceSceneMetadata,
  SocialSceneMetadata,
  SpeakScenarioMetadata,
  TravelPhraseMetadata,
  TravelSceneMetadata,
  Unit,
  VerbDeskMetadata,
} from "./types";

export const cefrRank: Record<CefrLevel, number> = {
  "A1": 0,
  "A2": 1,
  "B1": 2,
  "B2": 3,
  "C1": 4,
  "C2": 5
};

export const levels: LevelMetadata[] = [
  {
    "id": "A1",
    "title": "Survive the counter",
    "blurb": "Greet, order, count, and ask where you are. The first week in Portugal."
  },
  {
    "id": "A2",
    "title": "Hold a small talk",
    "blurb": "Weather, yesterday, plans, the chemist, the market — conversations that last two minutes."
  },
  {
    "id": "B1",
    "title": "Follow the country",
    "blurb": "Stories with two pasts, a news paragraph, the radio, a page of a book, a first subjunctive."
  },
  {
    "id": "B2",
    "title": "Stay in the room",
    "blurb": "Feeling, literature, disagreement, and the queue that turns into a chat."
  },
  {
    "id": "C1",
    "title": "The country at speed",
    "blurb": "A bulletin without the glossary, a column, an argument you don't leave."
  },
  {
    "id": "C2",
    "title": "The language itself",
    "blurb": "Literary analysis, philosophical discourse, formal writing — the language as an object of thought."
  }
];

export const units: Unit[] = [
  {
    "id": "a1-first",
    "level": "A1",
    "title": "First words",
    "titlePt": "Primeiras palavras",
    "blurb": "Hello, names, numbers, first and second.",
    "image": "/scenes/cafe.jpg"
  },
  {
    "id": "a1-city",
    "level": "A1",
    "title": "In the city",
    "titlePt": "Na cidade",
    "blurb": "Coffee, streets, time, tickets, a table.",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "a2-talk",
    "level": "A2",
    "title": "Daily talk",
    "titlePt": "Conversas do dia",
    "blurb": "Weather, the past, opinions.",
    "image": "/scenes/cafe.jpg"
  },
  {
    "id": "a2-life",
    "level": "A2",
    "title": "Out in life",
    "titlePt": "Ir à vida",
    "blurb": "Plans, health, shopping.",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "b1-listen-read",
    "level": "B1",
    "title": "Listen & read",
    "titlePt": "Ouvir e ler",
    "blurb": "Stories, news, radio, books.",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "b1-nuance",
    "level": "B1",
    "title": "Nuance",
    "titlePt": "Matizes",
    "blurb": "Hope, doubt, the subjunctive.",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "b1-work",
    "level": "B1",
    "title": "Work",
    "titlePt": "O trabalho",
    "blurb": "The interview, the CV, the contract, the formal email.",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "b1-life",
    "level": "B1",
    "title": "Out in life",
    "titlePt": "Ir à vida",
    "blurb": "The leaflet, the building, the environment — daily life past the A2 errands.",
    "image": "/scenes/stairwell.jpg"
  },
  {
    "id": "b2-fluent",
    "level": "B2",
    "title": "Fluency",
    "titlePt": "Fluência",
    "blurb": "Feeling, pages, argument, the street.",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "b2-life",
    "level": "B2",
    "title": "Life admin",
    "titlePt": "Vida prática",
    "blurb": "Housing, health, school, the counter, the screen.",
    "image": "/scenes/stairwell.jpg"
  },
  {
    "id": "c1-speed",
    "level": "C1",
    "title": "At speed",
    "titlePt": "Em velocidade",
    "blurb": "Radio, a column, the table that turns political.",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "c1-depth",
    "level": "C1",
    "title": "Depth",
    "titlePt": "Profundidade",
    "blurb": "Literature, the essay, the seminar, the byline.",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "c2-language",
    "level": "C2",
    "title": "The language itself",
    "titlePt": "A própria língua",
    "blurb": "Literary analysis, philosophical discourse, formal writing.",
    "image": "/scenes/miradouro.jpg"
  },
  {
    "id": "c2-craft",
    "level": "C2",
    "title": "Precision & style",
    "titlePt": "Precisão e estilo",
    "blurb": "Sources, narrative voice, public speech, and the edited sentence.",
    "image": "/scenes/books.jpg"
  }
];

export const lessons: LessonMetadata[] = [
  {
    "id": "a1-ola",
    "level": "A1",
    "unitId": "a1-first",
    "unit": "First words",
    "order": 1,
    "minutes": 8,
    "title": "Olá — hello in Portugal",
    "titlePt": "Olá",
    "skill": "speak",
    "summary": "Greet, introduce yourself, and say thank you — the first minute of any conversation.",
    "goals": [
      "Greet at the right time of day",
      "Say your name",
      "Thank someone"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTEtb2xhOm9sYQ==",
      "YTEtb2xhOmJvbSBkaWE=",
      "YTEtb2xhOmJvYSB0YXJkZQ==",
      "YTEtb2xhOmJvYSBub2l0ZQ==",
      "YTEtb2xhOmNoYW1vLW1l",
      "YTEtb2xhOm9icmlnYWRvIC8gb2JyaWdhZGE=",
      "YTEtb2xhOmRlIG5hZGE="
    ]
  },
  {
    "id": "a1-como-esta",
    "level": "A1",
    "unitId": "a1-first",
    "unit": "First words",
    "order": 2,
    "minutes": 10,
    "title": "Como está? — how are you",
    "titlePt": "Como está?",
    "skill": "speak",
    "summary": "Tu, você, and o senhor: three ways to say 'you', and the small-talk that follows.",
    "goals": [
      "Ask how someone is",
      "Pick tu vs. o senhor",
      "Give a short answer"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTEtY29tby1lc3RhOnR1ZG8gYmVt",
      "YTEtY29tby1lc3RhOmNvbW8gZXN0YQ==",
      "YTEtY29tby1lc3RhOmNvbW8gZXN0YXM=",
      "YTEtY29tby1lc3RhOmVzdG91IGJlbQ==",
      "YTEtY29tby1lc3RhOm1haXMgb3UgbWVub3M=",
      "YTEtY29tby1lc3RhOmUgbyBzZW5ob3I=",
      "YTEtY29tby1lc3RhOmVudGFv"
    ]
  },
  {
    "id": "a1-de-onde",
    "level": "A1",
    "unitId": "a1-first",
    "unit": "First words",
    "order": 3,
    "minutes": 10,
    "title": "De onde é? — where you're from",
    "titlePt": "De onde é?",
    "skill": "speak",
    "summary": "Origin, city, and languages — the three answers that turn a greeting into a conversation.",
    "goals": [
      "Say where you are from",
      "Say where you live",
      "Name the languages you speak"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTEtZGUtb25kZTpkZSBvbmRlIGU=",
      "YTEtZGUtb25kZTpzb3UgYWxlbWFvIC8gYWxlbWE=",
      "YTEtZGUtb25kZTp2aXZvIGVtIC8gbW9ybyBlbQ==",
      "YTEtZGUtb25kZTpmYWxv",
      "YTEtZGUtb25kZTplc3RvdSBhIGFwcmVuZGVy",
      "YTEtZGUtb25kZTpoYSBxdWFudG8gdGVtcG8=",
      "YTEtZGUtb25kZTphIHByaW1laXJhIHZleg=="
    ]
  },
  {
    "id": "a1-numeros",
    "level": "A1",
    "unitId": "a1-first",
    "unit": "First words",
    "order": 4,
    "minutes": 14,
    "title": "Números — prices at the counter",
    "titlePt": "Números",
    "skill": "listen",
    "summary": "Count to 20, hear euros, and catch a price the first time it is said.",
    "goals": [
      "Count 0–20",
      "Ask the price",
      "Hear euros and cents"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTEtbnVtZXJvczp6ZXJvIHVtIGRvaXMgdHJlcyBxdWF0cm8=",
      "YTEtbnVtZXJvczpjaW5jbyBzZWlzIHNldGUgb2l0byBub3ZlIGRleg==",
      "YTEtbnVtZXJvczpvbnpl",
      "YTEtbnVtZXJvczpkb3pl",
      "YTEtbnVtZXJvczp0cmV6ZQ==",
      "YTEtbnVtZXJvczpjYXRvcnpl",
      "YTEtbnVtZXJvczpxdWluemU=",
      "YTEtbnVtZXJvczpkZXphc3NlaXM=",
      "YTEtbnVtZXJvczpkZXphc3NldGU=",
      "YTEtbnVtZXJvczpkZXpvaXRv",
      "YTEtbnVtZXJvczpkZXphbm92ZQ==",
      "YTEtbnVtZXJvczp2aW50ZQ==",
      "YTEtbnVtZXJvczpldXJvIC8gZXVyb3M=",
      "YTEtbnVtZXJvczpxdWFudG8gY3VzdGE=",
      "YTEtbnVtZXJvczpzZSBmYXogZmF2b3I=",
      "YTEtbnVtZXJvczpmaWNhIGVt"
    ]
  },
  {
    "id": "a1-ordinais",
    "level": "A1",
    "unitId": "a1-first",
    "unit": "First words",
    "order": 5,
    "minutes": 14,
    "title": "O primeiro — first, second, the floor",
    "titlePt": "O primeiro",
    "skill": "mix",
    "summary": "1st to 10th, the queue, which floor — and why 25 de Abril is not an ordinal.",
    "goals": [
      "Say 1st–10th, matching gender",
      "Find a floor: rés-do-chão, primeiro andar",
      "Not turn 25 de Abril into vigésimo quinto"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YTEtb3JkaW5haXM6cHJpbWVpcm8gLyBwcmltZWlyYQ==",
      "YTEtb3JkaW5haXM6c2VndW5kbyAvIHNlZ3VuZGE=",
      "YTEtb3JkaW5haXM6dGVyY2Vpcm8gLyB0ZXJjZWlyYQ==",
      "YTEtb3JkaW5haXM6cXVhcnRvIC8gcXVhcnRh",
      "YTEtb3JkaW5haXM6cXVpbnRvIC8gcXVpbnRh",
      "YTEtb3JkaW5haXM6c2V4dG8gLyBzZXh0YQ==",
      "YTEtb3JkaW5haXM6c2V0aW1vIC8gc2V0aW1h",
      "YTEtb3JkaW5haXM6b2l0YXZvIC8gb2l0YXZh",
      "YTEtb3JkaW5haXM6bm9ubyAvIG5vbmE=",
      "YTEtb3JkaW5haXM6ZGVjaW1vIC8gZGVjaW1h",
      "YTEtb3JkaW5haXM6byByZXMtZG8tY2hhbw==",
      "YTEtb3JkaW5haXM6byBwcmltZWlybyBhbmRhcg==",
      "YTEtb3JkaW5haXM6YSBmaWxh",
      "YTEtb3JkaW5haXM6byB1bHRpbW8gLyBhIHVsdGltYQ=="
    ]
  },
  {
    "id": "a1-familia",
    "level": "A1",
    "unitId": "a1-first",
    "unit": "First words",
    "order": 6,
    "minutes": 10,
    "title": "Família — people around you",
    "titlePt": "Família",
    "skill": "speak",
    "summary": "Names, possessives, and the small talk of who you are with.",
    "goals": [
      "Name family members",
      "Use meu / minha",
      "Say where you are from"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTEtZmFtaWxpYTpldSBzb3U=",
      "YTEtZmFtaWxpYTpzb3UgZGU=",
      "YTEtZmFtaWxpYTptZXUgLyBtaW5oYQ==",
      "YTEtZmFtaWxpYTptYXJpZG8gLyBtdWxoZXI=",
      "YTEtZmFtaWxpYTpmaWxobyAvIGZpbGhh",
      "YTEtZmFtaWxpYTphbWlnbyAvIGFtaWdh",
      "YTEtZmFtaWxpYTpzb3ppbmhvIC8gc296aW5oYQ=="
    ]
  },
  {
    "id": "a1-bica",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 4,
    "minutes": 12,
    "title": "Uma bica — ordering coffee",
    "titlePt": "Uma bica",
    "skill": "speak",
    "summary": "The Lisbon espresso, the galão, and how to order like you live here.",
    "goals": [
      "Order coffee and a pastry",
      "Ask for here or to go",
      "Handle 'and for you?'"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTEtYmljYTp1bWEgYmljYQ==",
      "YTEtYmljYTp1bSBnYWxhbw==",
      "YTEtYmljYTp1bWEgbWVpYSBkZSBsZWl0ZQ==",
      "YTEtYmljYTp1bSBwYXN0ZWwgZGUgbmF0YQ==",
      "YTEtYmljYTpwYXJhIGFxdWkgLyBwYXJhIGxldmFy",
      "YTEtYmljYTphZ3VhIHNlbSBnYXM=",
      "YTEtYmljYTphIGNvbnRh"
    ]
  },
  {
    "id": "a1-onde-fica",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 5,
    "minutes": 12,
    "title": "Onde fica? — finding your way",
    "titlePt": "Onde fica?",
    "skill": "speak",
    "summary": "Ask where something is, catch left and right, and thank the stranger who helped.",
    "goals": [
      "Ask for a place",
      "Understand left / right / straight",
      "Excuse yourself in a crowd"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YTEtb25kZS1maWNhOm9uZGUgZmljYQ==",
      "YTEtb25kZS1maWNhOmRlc2N1bHBl",
      "YTEtb25kZS1maWNhOmNvbSBsaWNlbmNh",
      "YTEtb25kZS1maWNhOmEgZXNxdWVyZGEgLyBhIGRpcmVpdGE=",
      "YTEtb25kZS1maWNhOmVtIGZyZW50ZSAvIHNlbXByZSBlbSBmcmVudGU=",
      "YTEtb25kZS1maWNhOnBlcnRvIC8gbG9uZ2U=",
      "YTEtb25kZS1maWNhOmEgcGU="
    ]
  },
  {
    "id": "a1-horas",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 7,
    "minutes": 12,
    "title": "Que horas são? — time & opening hours",
    "titlePt": "Que horas são?",
    "skill": "listen",
    "summary": "Tell the time, catch opening hours, and not arrive at the museum on Monday.",
    "goals": [
      "Ask and tell the time",
      "Read opening hours",
      "Use hoje / amanhã / agora"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YTEtaG9yYXM6cXVlIGhvcmFzIHNhbw==",
      "YTEtaG9yYXM6c2FvIGR1YXMgaG9yYXM=",
      "YTEtaG9yYXM6bWVpby1kaWEgLyBtZWlhLW5vaXRl",
      "YTEtaG9yYXM6aG9qZSAvIGFtYW5oYSAvIGFnb3Jh",
      "YTEtaG9yYXM6YWJlcnRvIC8gZmVjaGFkbw==",
      "YTEtaG9yYXM6c2VndW5kYQ==",
      "YTEtaG9yYXM6dGVyY2E=",
      "YTEtaG9yYXM6cXVhcnRh",
      "YTEtaG9yYXM6cXVpbnRh",
      "YTEtaG9yYXM6c2V4dGE=",
      "YTEtaG9yYXM6c2FiYWRv",
      "YTEtaG9yYXM6ZG9taW5nbw==",
      "YTEtaG9yYXM6cGVxdWVuby1hbG1vY28gLyBhbG1vY28gLyBqYW50YXI="
    ]
  },
  {
    "id": "a1-dias",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 8,
    "minutes": 12,
    "title": "Dias e datas — days, dates, booking a time",
    "titlePt": "Dias e datas",
    "skill": "speak",
    "summary": "Name the weekdays, give a date, and book an hour — in Portugal you marcar uma hora to meet anyone.",
    "goals": [
      "Name the seven days of the week",
      "Say à segunda-feira and às três e meia",
      "Book a time: marcar uma hora"
    ],
    "image": "/scenes/phone.jpg",
    "vocabIds": [
      "YTEtZGlhczpzZWd1bmRhLWZlaXJh",
      "YTEtZGlhczp0ZXJjYS1mZWlyYQ==",
      "YTEtZGlhczpxdWFydGEtZmVpcmE=",
      "YTEtZGlhczpxdWludGEtZmVpcmE=",
      "YTEtZGlhczpzZXh0YS1mZWlyYQ==",
      "YTEtZGlhczpzYWJhZG8=",
      "YTEtZGlhczpkb21pbmdv",
      "YTEtZGlhczpob2plIC8gYW1hbmhh",
      "YTEtZGlhczptYXJjYXIgdW1hIGhvcmE=",
      "YTEtZGlhczphcyAgaG9yYXM=",
      "YTEtZGlhczplIG1laWEgLyB1bSBxdWFydG8=",
      "YTEtZGlhczpvIGRpYSAvIGEgc2VtYW5hIC8gbyBtZXM="
    ]
  },
  {
    "id": "a1-estacoes",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 9,
    "minutes": 12,
    "title": "As estações do ano — months and seasons",
    "titlePt": "As estações do ano",
    "skill": "mix",
    "summary": "Name the twelve months and the four seasons, and say when things happen — months take em, seasons take no or na.",
    "goals": [
      "Name the twelve months of the year",
      "Name the four seasons with their genders",
      "Say em março but no verão / na primavera"
    ],
    "image": "/scenes/miradouro.jpg",
    "vocabIds": [
      "YTEtZXN0YWNvZXM6amFuZWlybyBmZXZlcmVpcm8gbWFyY28gYWJyaWwgbWFpbyBqdW5obyBqdWxobyBhZ29zdG8gc2V0ZW1icm8gb3V0dWJybyBub3ZlbWJybyBkZXplbWJybw==",
      "YTEtZXN0YWNvZXM6YSBwcmltYXZlcmE=",
      "YTEtZXN0YWNvZXM6byB2ZXJhbw==",
      "YTEtZXN0YWNvZXM6byBvdXRvbm8=",
      "YTEtZXN0YWNvZXM6byBpbnZlcm5v",
      "YTEtZXN0YWNvZXM6YSBlc3RhY2FvIGRvIGFubw==",
      "YTEtZXN0YWNvZXM6byBtZXMgLyBvIGFubw==",
      "YTEtZXN0YWNvZXM6ZmF6IGNhbG9yIC8gZmF6IGZyaW8="
    ]
  },
  {
    "id": "a1-metro",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 10,
    "minutes": 12,
    "title": "O metro — tickets and trams",
    "titlePt": "Transportes",
    "skill": "mix",
    "summary": "Buy a ticket, ride the metro, and not miss your stop on the 28.",
    "goals": [
      "Name transport",
      "Buy a ticket",
      "Ask if this is the right stop"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YTEtbWV0cm86byBtZXRybyAvIG8gZWxlY3RyaWNvIC8gbyBhdXRvY2Fycm8=",
      "YTEtbWV0cm86byBjb21ib2lv",
      "YTEtbWV0cm86byBiaWxoZXRlIC8gbyBjYXJ0YW8=",
      "YTEtbWV0cm86YSBwYXJhZ2Vt",
      "YTEtbWV0cm86c2VudGlkbw==",
      "YTEtbWV0cm86dmFpIHBhcmE=",
      "YTEtbWV0cm86ZGVzY2VyIC8gc2Fpcg=="
    ]
  },
  {
    "id": "a1-roupa",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 11,
    "minutes": 12,
    "title": "Clothes and colours",
    "titlePt": "Roupa e cores",
    "skill": "mix",
    "summary": "Name the colours, say what you are wearing, and ask for a size — at any shop in Portugal.",
    "goals": [
      "Name the main colours with gender agreement",
      "Use the clothes words: camisola, calças, vestido, sapatos",
      "Ask o tamanho / o número in a shop"
    ],
    "image": "/scenes/market.jpg",
    "vocabIds": [
      "YTEtcm91cGE6dmVybWVsaG8gLyB2ZXJtZWxoYQ==",
      "YTEtcm91cGE6YXp1bA==",
      "YTEtcm91cGE6dmVyZGU=",
      "YTEtcm91cGE6cHJldG8gLyBwcmV0YQ==",
      "YTEtcm91cGE6Y2luemVudG8gLyBjaW56ZW50YQ==",
      "YTEtcm91cGE6Y29yLWRlLXJvc2E=",
      "YTEtcm91cGE6YSBjYW1pc29sYSAvIGFzIGNhbGNhcw==",
      "YTEtcm91cGE6byB2ZXN0aWRvIC8gb3Mgc2FwYXRvcw==",
      "YTEtcm91cGE6byBjYXNhY28gLyBvIGZhdG8=",
      "YTEtcm91cGE6byB0YW1hbmhvIC8gbyBudW1lcm8="
    ]
  },
  {
    "id": "a1-mesa",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 12,
    "minutes": 12,
    "title": "Uma mesa — sitting down to eat",
    "titlePt": "A mesa",
    "skill": "speak",
    "summary": "Ask for a table, read the ementa, order, and ask for the bill — the other half of small talk.",
    "goals": [
      "Ask for a table",
      "Order from the ementa",
      "Ask for a conta"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTEtbWVzYTp1bWEgbWVzYSBwYXJhIGRvaXM=",
      "YTEtbWVzYTphIGVtZW50YSAvIG8gcHJhdG8gZG8gZGlh",
      "YTEtbWVzYTpxdWVyaWEgLyBwYXJhIG1pbQ==",
      "YTEtbWVzYTphZ3VhIC8gdmluaG8gZGEgY2FzYQ==",
      "YTEtbWVzYTphIGNvbnRh",
      "YTEtbWVzYTplc3RhIGluY2x1aWRv",
      "YTEtbWVzYTplc3RhdmEgbXVpdG8gYm9t"
    ]
  },
  {
    "id": "a1-rotina",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 13,
    "minutes": 12,
    "title": "A minha rotina — the daily routine",
    "titlePt": "A minha rotina",
    "skill": "mix",
    "summary": "Describe your day: reflexive verbs like levanto-me and deito-me, times of day, and how often things happen.",
    "goals": [
      "Say the daily verbs: levanto-me, visto-me, deito-me",
      "Name the times of day: de manhã, à tarde, à noite",
      "Say how often: sempre, às vezes, nunca, todos os dias"
    ],
    "image": "/scenes/kitchen-radio.jpg",
    "vocabIds": [
      "YTEtcm90aW5hOmxldmFudG8tbWU=",
      "YTEtcm90aW5hOmFjb3Jkbw==",
      "YTEtcm90aW5hOnRvbW8gbyBwZXF1ZW5vLWFsbW9jbw==",
      "YTEtcm90aW5hOnZpc3RvLW1l",
      "YTEtcm90aW5hOnNhaW8gZGUgY2FzYQ==",
      "YTEtcm90aW5hOnZvbHRvIHBhcmEgY2FzYQ==",
      "YTEtcm90aW5hOmphbnRv",
      "YTEtcm90aW5hOmRlaXRvLW1l",
      "YTEtcm90aW5hOmRlIG1hbmhhIC8gYSB0YXJkZSAvIGEgbm9pdGU=",
      "YTEtcm90aW5hOnNlbXByZSAvIGFzIHZlemVzIC8gbnVuY2E=",
      "YTEtcm90aW5hOnRvZG9zIG9zIGRpYXMgLyBkdWFzIHZlemVzIHBvciBzZW1hbmE="
    ]
  },
  {
    "id": "a1-parabens",
    "level": "A1",
    "unitId": "a1-city",
    "unit": "In the city",
    "order": 14,
    "minutes": 12,
    "title": "Parabéns! — birthdays, holidays, invitations",
    "titlePt": "Parabéns!",
    "skill": "speak",
    "summary": "Wish someone Parabéns, Feliz aniversário, Feliz Natal or Bom Ano Novo — and accept or decline an invitation.",
    "goals": [
      "Wish Parabéns, Feliz aniversário, Feliz Natal, Bom Ano Novo",
      "Invite someone: queres vir…?",
      "Accept or decline an invitation politely"
    ],
    "image": "/scenes/family-lunch.jpg",
    "vocabIds": [
      "YTEtcGFyYWJlbnM6cGFyYWJlbnM=",
      "YTEtcGFyYWJlbnM6ZmVsaXogYW5pdmVyc2FyaW8=",
      "YTEtcGFyYWJlbnM6ZmVsaXogbmF0YWw=",
      "YTEtcGFyYWJlbnM6Ym9tIGFubyBub3Zv",
      "YTEtcGFyYWJlbnM6byBjb252aXRl",
      "YTEtcGFyYWJlbnM6cXVlcmVzIHZpcg==",
      "YTEtcGFyYWJlbnM6YSBmZXN0YQ==",
      "YTEtcGFyYWJlbnM6byBib2xv",
      "YTEtcGFyYWJlbnM6c2ltIGNsYXJvIC8gY29tIHRvZG8gbyBnb3N0bw==",
      "YTEtcGFyYWJlbnM6bmFvIHBvc3NvIC8gb3V0cmEgdmV6"
    ]
  },
  {
    "id": "a2-tempo",
    "level": "A2",
    "unitId": "a2-talk",
    "unit": "Daily talk",
    "order": 1,
    "minutes": 10,
    "title": "O tempo — weather small talk",
    "titlePt": "O tempo",
    "skill": "speak",
    "summary": "The safest five minutes of Portuguese: rain, sun, and complaining together.",
    "goals": [
      "Describe the weather",
      "Respond to a stranger",
      "Use está + adjective"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YTItdGVtcG86ZXN0YSBzb2wgLyBlc3RhIG51YmxhZG8=",
      "YTItdGVtcG86ZXN0YSBhIGNob3Zlcg==",
      "YTItdGVtcG86ZXN0YSBjYWxvciAvIGVzdGEgZnJpbw==",
      "YTItdGVtcG86byB2ZW50byAvIG8gbmV2b2Vpcm8=",
      "YTItdGVtcG86dW0gZGlhIGxpbmRv",
      "YTItdGVtcG86bmFvIGVzdGE=",
      "YTItdGVtcG86byBndWFyZGEtY2h1dmE="
    ]
  },
  {
    "id": "a2-ontem",
    "level": "A2",
    "unitId": "a2-talk",
    "unit": "Daily talk",
    "order": 2,
    "minutes": 15,
    "title": "Ontem — what I did yesterday",
    "titlePt": "Pretérito",
    "skill": "speak",
    "summary": "The pretérito perfeito: yesterday's story in a handful of verbs.",
    "goals": [
      "Conjugate regular -ar/-er/-ir in the past",
      "Use ontem / anteontem",
      "Tell a three-line story"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTItb250ZW06b250ZW0gLyBhbnRlb250ZW0=",
      "YTItb250ZW06ZnVpIC8gZm9zdGUgLyBmb2k=",
      "YTItb250ZW06dmkgLyB2aXN0ZSAvIHZpdQ==",
      "YTItb250ZW06Y29taSAvIGJlYmk=",
      "YTItb250ZW06Z29zdGVp",
      "YTItb250ZW06ZXN0aXZlIC8gZXN0ZXZl",
      "YTItb250ZW06Y2hlZ3VlaSAvIHNhaQ=="
    ]
  },
  {
    "id": "a2-gosto",
    "level": "A2",
    "unitId": "a2-talk",
    "unit": "Daily talk",
    "order": 3,
    "minutes": 12,
    "title": "Gosto — opinions without a fight",
    "titlePt": "Opiniões",
    "skill": "speak",
    "summary": "Like, prefer, and disagree politely over coffee, football, and fado.",
    "goals": [
      "Use gostar de",
      "Prefer and compare",
      "Disagree without heat"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTItZ29zdG86Z29zdG8gZGUgLyBuYW8gZ29zdG8gZGU=",
      "YTItZ29zdG86YWRvcm8gLyBkZXRlc3Rv",
      "YTItZ29zdG86cHJlZmlybw==",
      "YTItZ29zdG86YWNobyBxdWU=",
      "YTItZ29zdG86dGFtYmVtIC8gdGFtYmVtIG5hbw==",
      "YTItZ29zdG86cG9pcyAvIHBvaXMgbmFv",
      "YTItZ29zdG86bWFpcyBkbyBxdWU="
    ]
  },
  {
    "id": "a2-trabalho",
    "level": "A2",
    "unitId": "a2-talk",
    "unit": "Daily talk",
    "order": 4,
    "minutes": 12,
    "title": "O trabalho — what you do",
    "titlePt": "O trabalho",
    "skill": "speak",
    "summary": "Job, study, holidays — the small-talk that follows 'where are you from?'.",
    "goals": [
      "Ask what someone does",
      "Answer without a CV",
      "Keep it short and human"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTItdHJhYmFsaG86byBxdWUgZmF6",
      "YTItdHJhYmFsaG86dHJhYmFsaG8gZW0gLyB0cmFiYWxobyBjb20=",
      "YTItdHJhYmFsaG86ZXN0dWRvIC8gZXN0b3UgcmVmb3JtYWRv",
      "YTItdHJhYmFsaG86ZXN0b3UgZGUgZmVyaWFz",
      "YTItdHJhYmFsaG86dHJhYmFsaG8gYSBwYXJ0aXIgZGUgY2FzYQ==",
      "YTItdHJhYmFsaG86Z29zdG8gZG8gcXVlIGZhY28=",
      "YTItdHJhYmFsaG86ZSBjb21wbGljYWRvIGV4cGxpY2Fy"
    ]
  },
  {
    "id": "a2-tempos-livres",
    "level": "A2",
    "unitId": "a2-talk",
    "unit": "Daily talk",
    "order": 5,
    "minutes": 12,
    "title": "Free time — sport, the beach, festas",
    "titlePt": "Tempos livres",
    "skill": "mix",
    "summary": "Talk sport, beach days, and festas — the small talk Portugal runs on.",
    "goals": [
      "Talk sport: futebol, jogos, equipas, adeptos",
      "Plan praia e mar days",
      "Handle festas, arraiais and convites",
      "Invite with vamos…? or the polite queria…"
    ],
    "image": "/scenes/miradouro.jpg",
    "vocabIds": [
      "YTItdGVtcG9zLWxpdnJlczpvIGZ1dGVib2wgLyBvIGpvZ28=",
      "YTItdGVtcG9zLWxpdnJlczphIGVxdWlwYSAvIG8gYWRlcHRv",
      "YTItdGVtcG9zLWxpdnJlczpvIGJhc3F1ZXRlYm9sIC8gbyB2b2xlaWJvbCAvIG8gYW5kZWJvbA==",
      "YTItdGVtcG9zLWxpdnJlczphIHByYWlhIC8gbyBtYXI=",
      "YTItdGVtcG9zLWxpdnJlczphIGZlc3RhIC8gbyBhcnJhaWFs",
      "YTItdGVtcG9zLWxpdnJlczpvIGNvbnZpdGUgLyBvIGNvbnZpZGFkbw==",
      "YTItdGVtcG9zLWxpdnJlczpvIGhvYmJ5IC8gbyBwYXNzYXRlbXBv",
      "YTItdGVtcG9zLWxpdnJlczpvIGZlcmlhZG8=",
      "YTItdGVtcG9zLWxpdnJlczpvIG5hdGFsIC8gYSBwYXNjb2E=",
      "YTItdGVtcG9zLWxpdnJlczpvIHNhbyBqb2Fv",
      "YTItdGVtcG9zLWxpdnJlczpvcyBzYW50b3MgcG9wdWxhcmVz",
      "YTItdGVtcG9zLWxpdnJlczphIHRyYWRpY2FvIC8gbyBjb3N0dW1l"
    ]
  },
  {
    "id": "a2-amigos",
    "level": "A2",
    "unitId": "a2-talk",
    "unit": "Daily talk",
    "order": 6,
    "minutes": 10,
    "title": "Os amigos — meeting friends",
    "titlePt": "Amigos",
    "skill": "speak",
    "summary": "Introduce yourself, remember names, and order a round — with tu.",
    "goals": [
      "Introduce yourself with tu",
      "Ask names and where people are from",
      "Suggest a round of drinks"
    ],
    "image": "/scenes/terrace.jpg",
    "vocabIds": [
      "YTItYW1pZ29zOmFtaWdvIC8gYW1pZ2E=",
      "YTItYW1pZ29zOmNvbmhlY2Vy",
      "YTItYW1pZ29zOmFwcmVzZW50YXItc2U=",
      "YTItYW1pZ29zOnByYXplcg==",
      "YTItYW1pZ29zOnVtYSByb2RhZGE=",
      "YTItYW1pZ29zOmRlIG9uZGUgZXM="
    ]
  },
  {
    "id": "a2-planos",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 4,
    "minutes": 12,
    "title": "Vamos? — making plans",
    "titlePt": "Planos",
    "skill": "speak",
    "summary": "Propose a time, a place, and a graceful way out if they can't.",
    "goals": [
      "Use ir + infinitive",
      "Suggest with vamos / que tal",
      "Accept or decline"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YTItcGxhbm9zOnZhbW9z",
      "YTItcGxhbm9zOnF1ZSB0YWw=",
      "YTItcGxhbm9zOnZvdSAvIHZhbW9z",
      "YTItcGxhbm9zOnBvZGUgc2Vy",
      "YTItcGxhbm9zOm5hbyBwb3Nzbw==",
      "YTItcGxhbm9zOm1hcmNhciAvIGRlc21hcmNhcg==",
      "YTItcGxhbm9zOmEgbm9pdGUgLyBkZSBtYW5oYSAvIGEgdGFyZGU="
    ]
  },
  {
    "id": "a2-farmacia",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 5,
    "minutes": 12,
    "title": "Farmácia — asking for help",
    "titlePt": "Saúde",
    "skill": "speak",
    "summary": "Body, chemist, and the sentences you hope not to need — and will.",
    "goals": [
      "Name symptoms",
      "Ask at a farmácia",
      "Understand simple advice"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTItZmFybWFjaWE6ZG9pLW1l",
      "YTItZmFybWFjaWE6YSBjYWJlY2EgLyBhIGdhcmdhbnRhIC8gYSB0b3NzZQ==",
      "YTItZmFybWFjaWE6dGVuaG8gZmVicmUgLyBlc3RvdSBjb25zdGlwYWRv",
      "YTItZmFybWFjaWE6c2VtIHJlY2VpdGE=",
      "YTItZmFybWFjaWE6ZGUgbWFuaGEgZSBhIG5vaXRl",
      "YTItZmFybWFjaWE6cHJlY2lzbyBkZSB1bSBtZWRpY28=",
      "YTItZmFybWFjaWE6byBzZWd1cm8gLyBvIGNhcnRhbyBldXJvcGV1"
    ]
  },
  {
    "id": "a2-saude",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 6,
    "minutes": 12,
    "title": "At the health centre — the doctor and 112",
    "titlePt": "No centro de saúde",
    "skill": "mix",
    "summary": "Register at the centro de saúde, book a consulta, describe symptoms properly — and know 112.",
    "goals": [
      "Register (inscrição) and become utente",
      "Mark a consulta",
      "Describe symptoms formally",
      "Call 112 in an emergency"
    ],
    "image": "/scenes/farmacia.jpg",
    "vocabIds": [
      "YTItc2F1ZGU6byBjZW50cm8gZGUgc2F1ZGU=",
      "YTItc2F1ZGU6byB1dGVudGUgLyBhIHV0ZW50ZQ==",
      "YTItc2F1ZGU6YSBpbnNjcmljYW8=",
      "YTItc2F1ZGU6bWFyY2FyIHVtYSBjb25zdWx0YQ==",
      "YTItc2F1ZGU6YSBmZWJyZSAvIGEgdG9zc2UgLyBhIGRvciBkZSBnYXJnYW50YQ==",
      "YTItc2F1ZGU6YSBlbWVyZ2VuY2lhIC8gbyAxMTI=",
      "YTItc2F1ZGU6byBzbnMgMjQ="
    ]
  },
  {
    "id": "a2-compras",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 7,
    "minutes": 12,
    "title": "O mercado — shopping talk",
    "titlePt": "Compras",
    "skill": "mix",
    "summary": "Fruit, sizes, and the half-kilo of olives that starts a conversation.",
    "goals": [
      "Ask for quantities",
      "Talk sizes and colours",
      "Handle a simple complaint"
    ],
    "image": "/scenes/cafe.jpg",
    "vocabIds": [
      "YTItY29tcHJhczp1bSBxdWFydG8gLyBtZWlvIHF1aWxv",
      "YTItY29tcHJhczptYWlzIHVtIHBvdWNvIC8gY2hlZ2E=",
      "YTItY29tcHJhczpvIHRhbWFuaG8gLyBvIG51bWVybw==",
      "YTItY29tcHJhczpwcm92YXI=",
      "YTItY29tcHJhczpmaWNhbSBiZW0=",
      "YTItY29tcHJhczphIHRyb2NhIC8gbyByZWVtYm9sc28=",
      "YTItY29tcHJhczpkZW1hc2lhZG8gY2Fybw=="
    ]
  },
  {
    "id": "a2-hotel",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 8,
    "minutes": 12,
    "title": "O quarto — checking in",
    "titlePt": "O quarto",
    "skill": "speak",
    "summary": "Check in with a reserva, ask about breakfast and Wi-Fi, and report what does not work in the room.",
    "goals": [
      "Check in with a reserva",
      "Ask about o pequeno-almoço and Wi-Fi",
      "Report a problem with o quarto"
    ],
    "image": "/scenes/doorway.jpg",
    "vocabIds": [
      "YTItaG90ZWw6byBxdWFydG8gKGR1cGxvIC8gaW5kaXZpZHVhbCk=",
      "YTItaG90ZWw6YSByZXNlcnZh",
      "YTItaG90ZWw6YSByZWNlY2Fv",
      "YTItaG90ZWw6YSBjaGF2ZSAvIG8gY2FydGFv",
      "YTItaG90ZWw6cG9yIG5vaXRl",
      "YTItaG90ZWw6byBwZXF1ZW5vLWFsbW9jbw==",
      "YTItaG90ZWw6byB3aS1maSAvIGEgcGFsYXZyYS1wYXNzZQ==",
      "YTItaG90ZWw6bmFvIGZ1bmNpb25hIC8gZXN0YSBhdmFyaWFkbw=="
    ]
  },
  {
    "id": "a2-telefone",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 9,
    "minutes": 12,
    "title": "Está? — on the phone",
    "titlePt": "Ao telefone",
    "skill": "speak",
    "summary": "Open with Está?, ask for the person, leave a message, spell your name — the calls services in Portugal expect.",
    "goals": [
      "Open a call with Está? / Estou",
      "Ask posso falar com…",
      "Leave a recado (message)",
      "Spell a name letra a letra",
      "End the call politely"
    ],
    "image": "/scenes/phone.jpg",
    "vocabIds": [
      "YTItdGVsZWZvbmU6ZXN0YSAvIGVzdG91",
      "YTItdGVsZWZvbmU6cXVlbSBmYWxh",
      "YTItdGVsZWZvbmU6cG9zc28gZmFsYXIgY29t",
      "YTItdGVsZWZvbmU6ZGVpeGFyIHVtIHJlY2Fkbw==",
      "YTItdGVsZWZvbmU6bGV0cmEgYSBsZXRyYQ==",
      "YTItdGVsZWZvbmU6ZXN0YSBvY3VwYWRvL2E=",
      "YTItdGVsZWZvbmU6YXRlIGphIC8gYWRldXM="
    ]
  },
  {
    "id": "a2-ctt-banco",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 10,
    "minutes": 12,
    "title": "Post office and multibanco",
    "titlePt": "CTT e banco",
    "skill": "mix",
    "summary": "Send a letter or a parcel at the CTT, buy stamps, and use the multibanco like a local.",
    "goals": [
      "Send a carta / encomenda at the CTT",
      "Buy selos and ask the price of sending",
      "Use the multibanco: levantar dinheiro, pagar prestações",
      "Know the words that differ in Brazil"
    ],
    "image": "/scenes/ticket.jpg",
    "vocabIds": [
      "YTItY3R0LWJhbmNvOmEgY2FydGEgLyBhIGVuY29tZW5kYQ==",
      "YTItY3R0LWJhbmNvOm9zIHNlbG9z",
      "YTItY3R0LWJhbmNvOm8gY29ycmVpbyAvIG9zIGN0dA==",
      "YTItY3R0LWJhbmNvOmVudmlhciAodW1hIGNhcnRhIC8gZW5jb21lbmRhKQ==",
      "YTItY3R0LWJhbmNvOm8gYmFuY28=",
      "YTItY3R0LWJhbmNvOm8gbXVsdGliYW5jbw==",
      "YTItY3R0LWJhbmNvOmxldmFudGFyIGRpbmhlaXJv",
      "YTItY3R0LWJhbmNvOnBhZ2FyIHByZXN0YWNvZXM="
    ]
  },
  {
    "id": "a2-casa",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 11,
    "minutes": 12,
    "title": "Renting a room or a flat",
    "titlePt": "A casa",
    "skill": "mix",
    "summary": "Search for a quarto or apartamento, ask about a renda and a caução, and read the contrato before you sign.",
    "goals": [
      "Search ads: quarto vs apartamento",
      "Ask quanto é a renda and the caução",
      "Name the electrodomésticos in a room",
      "Talk to o senhorio on a visita"
    ],
    "image": "/scenes/balcony.jpg",
    "vocabIds": [
      "YTItY2FzYTpvIHF1YXJ0byAocGFyYSBhbHVnYXIp",
      "YTItY2FzYTpvIGFwYXJ0YW1lbnRv",
      "YTItY2FzYTphIHJlbmRh",
      "YTItY2FzYTphIGNhdWNhbw==",
      "YTItY2FzYTpvIGNvbnRyYXRvIGRlIGFycmVuZGFtZW50bw==",
      "YTItY2FzYTpvIHNlbmhvcmlvIC8gYSBzZW5ob3JpYQ==",
      "YTItY2FzYTpvcyBlbGVjdHJvZG9tZXN0aWNvcw==",
      "YTItY2FzYTphIGF2YXJpYQ==",
      "YTItY2FzYTphIHJlcGFyYWNhbw==",
      "YTItY2FzYTp1cmdlbnRl",
      "YTItY2FzYTpuYW8gZnVuY2lvbmE=",
      "YTItY2FzYTplc3RhIGF2YXJpYWRvIC8gZXN0cmFnYWRv",
      "YTItY2FzYTphIGZ1Z2EgZGUgYWd1YQ=="
    ]
  },
  {
    "id": "a2-papeis",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 12,
    "minutes": 12,
    "title": "Papéis — the paperwork of week one",
    "titlePt": "Papéis",
    "skill": "mix",
    "summary": "NIF, Finanças, Segurança Social, Cartão de Cidadão, Loja do Cidadão: the words a mover needs in week one.",
    "goals": [
      "Ask for and give your NIF",
      "Name Finanças, Segurança Social, Cartão de Cidadão and Loja do Cidadão",
      "Handle a counter dialogue in the você register",
      "Know the words that differ in Brazil"
    ],
    "image": "/scenes/centro-saude.jpg",
    "vocabIds": [
      "YTItcGFwZWlzOm8gbmlmIChudW1lcm8gZGUgaWRlbnRpZmljYWNhbyBmaXNjYWwp",
      "YTItcGFwZWlzOmFzIGZpbmFuY2Fz",
      "YTItcGFwZWlzOmEgc2VndXJhbmNhIHNvY2lhbA==",
      "YTItcGFwZWlzOm8gY2FydGFvIGRlIGNpZGFkYW8=",
      "YTItcGFwZWlzOmEgbG9qYSBkbyBjaWRhZGFv",
      "YTItcGFwZWlzOmEgbWFyY2E=",
      "YTItcGFwZWlzOm8gZ3VpY2hl",
      "YTItcGFwZWlzOmEgc2VuaGE="
    ]
  },
  {
    "id": "a2-escola",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 13,
    "minutes": 12,
    "title": "A escola dos filhos — matrícula, encarregado de educação, faltas",
    "titlePt": "A escola",
    "skill": "mix",
    "summary": "Talking to your child's school: the matrícula, the encarregado de educação, a reunião de pais and how to justify faltas.",
    "goals": [
      "Do the matrícula at the secretaria",
      "Say who the encarregado de educação is",
      "Ask about a reunião de pais and report faltas"
    ],
    "image": "/scenes/doorway.jpg",
    "vocabIds": [
      "YTItZXNjb2xhOmEgbWF0cmljdWxh",
      "YTItZXNjb2xhOmEgc2VjcmV0YXJpYQ==",
      "YTItZXNjb2xhOm8gZW5jYXJyZWdhZG8gZGUgZWR1Y2FjYW8=",
      "YTItZXNjb2xhOmEgcmV1bmlhbyBkZSBwYWlz",
      "YTItZXNjb2xhOmEgZmFsdGE=",
      "YTItZXNjb2xhOmp1c3RpZmljYXIgdW1hIGZhbHRh",
      "YTItZXNjb2xhOm8gYm9sZXRpbSAvIGFzIG5vdGFz"
    ]
  },
  {
    "id": "a2-comboio-carro",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 14,
    "minutes": 12,
    "title": "Comboio e carro — CP, o Alfa Pendular, portagens e rent-a-car",
    "titlePt": "Comboio e carro",
    "skill": "mix",
    "summary": "Intercity travel in Portugal: the CP trains, the Alfa Pendular, Via Verde toll lanes and renting a car.",
    "goals": [
      "Buy an intercity ticket with a CP comboio",
      "Know the Alfa Pendular and the difference it makes",
      "Drive toll roads with portagens / Via Verde, or rent a car"
    ],
    "image": "/scenes/ticket.jpg",
    "vocabIds": [
      "YTItY29tYm9pby1jYXJybzpvIGNvbWJvaW8=",
      "YTItY29tYm9pby1jYXJybzphIGNw",
      "YTItY29tYm9pby1jYXJybzpvIGFsZmEgcGVuZHVsYXI=",
      "YTItY29tYm9pby1jYXJybzppZGEgZSB2b2x0YSAvIHNvIGRlIGlkYQ==",
      "YTItY29tYm9pby1jYXJybzpvIGNhaXMgLyBhIGxpbmhh",
      "YTItY29tYm9pby1jYXJybzphcyBwb3J0YWdlbnM=",
      "YTItY29tYm9pby1jYXJybzphIHZpYSB2ZXJkZQ==",
      "YTItY29tYm9pby1jYXJybzphbHVnYXIgdW0gY2Fycm8gKHJlbnQtYS1jYXIp"
    ]
  },
  {
    "id": "a2-empadronamento",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 15,
    "minutes": 10,
    "title": "Atestado de residência — asking for proof of residence",
    "titlePt": "O atestado de residência",
    "skill": "mix",
    "summary": "The junta de freguesia, o atestado de residência, o comprovativo de morada: how to ask for proof of residence in Portugal.",
    "goals": [
      "Say you want to ask for a certificate of residence (queria pedir um atestado de residência)",
      "Name the proof of address: contrato de arrendamento or uma fatura",
      "Give your full morada at a counter in the você register"
    ],
    "image": "/scenes/doorway.jpg",
    "vocabIds": [
      "YTItZW1wYWRyb25hbWVudG86byBhdGVzdGFkbyBkZSByZXNpZGVuY2lh",
      "YTItZW1wYWRyb25hbWVudG86YSBqdW50YSBkZSBmcmVndWVzaWE=",
      "YTItZW1wYWRyb25hbWVudG86byBjb21wcm92YXRpdm8gZGUgbW9yYWRh",
      "YTItZW1wYWRyb25hbWVudG86YSBtb3JhZGE=",
      "YTItZW1wYWRyb25hbWVudG86byBjb250cmF0byBkZSBhcnJlbmRhbWVudG8=",
      "YTItZW1wYWRyb25hbWVudG86YSBmYXR1cmE=",
      "YTItZW1wYWRyb25hbWVudG86cGVkaXI="
    ]
  },
  {
    "id": "a2-imt",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 16,
    "minutes": 10,
    "title": "A carta de condução — the IMT",
    "titlePt": "A carta de condução",
    "skill": "mix",
    "summary": "Exchanging a foreign driving licence at the IMT: a carta de condução, trocar a carta, o prazo, o seguro do carro.",
    "goals": [
      "Ask to exchange a foreign licence (queria trocar a minha carta estrangeira)",
      "Name the documents: passaporte, comprovativo de morada",
      "Ask about o prazo and the seguro in the você register"
    ],
    "image": "/scenes/street.jpg",
    "vocabIds": [
      "YTItaW10OmEgY2FydGEgZGUgY29uZHVjYW8=",
      "YTItaW10Om8gaW10",
      "YTItaW10OnRyb2NhciAoYSBjYXJ0YSk=",
      "YTItaW10OmEgY2FydGEgZXN0cmFuZ2VpcmE=",
      "YTItaW10Om8gY29kaWdvIGRhIGVzdHJhZGE=",
      "YTItaW10Om8gc2VndXJvIChkbyBjYXJybyk=",
      "YTItaW10Om8gcHJhem8="
    ]
  },
  {
    "id": "a2-irs",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 17,
    "minutes": 10,
    "title": "O IRS — the tax return",
    "titlePt": "O IRS",
    "skill": "mix",
    "summary": "The declaration of IRS: a declaração, entregar, o prazo, o reembolso — what a resident files every spring.",
    "goals": [
      "Ask about your declaração de IRS at as Finanças",
      "Ask the prazo (deadline) and whether you can entregar online",
      "Ask about o reembolso in the você register"
    ],
    "image": "/scenes/ticket.jpg",
    "vocabIds": [
      "YTItaXJzOm8gaXJz",
      "YTItaXJzOmEgZGVjbGFyYWNhbyAoZGUgaXJzKQ==",
      "YTItaXJzOmVudHJlZ2Fy",
      "YTItaXJzOm8gcHJhem8=",
      "YTItaXJzOm8gcmVlbWJvbHNv",
      "YTItaXJzOm8gcmVuZGltZW50bw==",
      "YTItaXJzOm8gcG9ydGFsIGRhcyBmaW5hbmNhcw=="
    ]
  },
  {
    "id": "a2-seguranca-social",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 18,
    "minutes": 10,
    "title": "A Segurança Social — appointments and subsídio",
    "titlePt": "A Segurança Social",
    "skill": "mix",
    "summary": "At the Segurança Social: marcar um atendimento, o n.º de beneficiário, um subsídio, a baixa médica — and the online alternative.",
    "goals": [
      "Book an atendimento (queria marcar um atendimento)",
      "Ask about um subsídio with your n.º de beneficiário",
      "Confirm dia e hora in the você register"
    ],
    "image": "/scenes/office.jpg",
    "vocabIds": [
      "YTItc2VndXJhbmNhLXNvY2lhbDptYXJjYXIgdW0gYXRlbmRpbWVudG8=",
      "YTItc2VndXJhbmNhLXNvY2lhbDpvIGF0ZW5kaW1lbnRv",
      "YTItc2VndXJhbmNhLXNvY2lhbDpvIHN1YnNpZGlv",
      "YTItc2VndXJhbmNhLXNvY2lhbDpvIHN1YnNpZGlvIGRlIGRlc2VtcHJlZ28=",
      "YTItc2VndXJhbmNhLXNvY2lhbDphIGJhaXhhIG1lZGljYQ==",
      "YTItc2VndXJhbmNhLXNvY2lhbDpvIG7CuiBkZSBiZW5lZmljaWFyaW8=",
      "YTItc2VndXJhbmNhLXNvY2lhbDpvIGRvY3VtZW50byBkZSBpZGVudGlmaWNhY2Fv"
    ]
  },
  {
    "id": "a2-restaurante",
    "level": "A2",
    "unitId": "a2-life",
    "unit": "Out in life",
    "order": 19,
    "minutes": 12,
    "title": "No restaurante — dietary needs, the bill, complaints",
    "titlePt": "No restaurante",
    "skill": "mix",
    "summary": "Deepens a1-mesa: dietary requirements, splitting the bill, and polite complaints at a Portuguese restaurant.",
    "goals": [
      "Say you are vegetarian or have an allergy: sou vegetariano, tenho alergia a…",
      "Ask for the bill and split it: a conta, se faz favor; vamos dividir",
      "Make a polite complaint about the food"
    ],
    "image": "/scenes/tasca.jpg",
    "vocabIds": [
      "YTItcmVzdGF1cmFudGU6c291IHZlZ2V0YXJpYW5vIC8gdmVnZXRhcmlhbmE=",
      "YTItcmVzdGF1cmFudGU6dGVuaG8gYWxlcmdpYSBh",
      "YTItcmVzdGF1cmFudGU6c2VtIC8gY29t",
      "YTItcmVzdGF1cmFudGU6YSBjb250YQ==",
      "YTItcmVzdGF1cmFudGU6ZGl2aWRpciBhIGNvbnRh",
      "YTItcmVzdGF1cmFudGU6ZXN0YSBmcmlvIC8gZXN0YSBxdWVpbWFkbw==",
      "YTItcmVzdGF1cmFudGU6byBzdW1v",
      "YTItcmVzdGF1cmFudGU6byBjb3V2ZXJ0"
    ]
  },
  {
    "id": "b1-historia",
    "level": "B1",
    "unitId": "b1-listen-read",
    "unit": "Listen & read",
    "order": 1,
    "minutes": 15,
    "title": "Contar histórias — then vs. used to",
    "titlePt": "Histórias",
    "skill": "speak",
    "summary": "Pretérito vs. imperfeito: the two pasts that make a story sound like a story.",
    "goals": [
      "Choose perfeito vs. imperfeito",
      "Set a scene, then land an event",
      "Tell a 60-second anecdote"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YjEtaGlzdG9yaWE6cXVhbmRvIC8gZW5xdWFudG8=",
      "YjEtaGlzdG9yaWE6Y29zdHVtYSh2YSk=",
      "YjEtaGlzdG9yaWE6ZGUgcmVwZW50ZQ==",
      "YjEtaGlzdG9yaWE6YWluZGEgLyBqYSBuYW8=",
      "YjEtaGlzdG9yaWE6bmFxdWVsYSBhbHR1cmE=",
      "YjEtaGlzdG9yaWE6bGVtYnJvLW1lIGRl",
      "YjEtaGlzdG9yaWE6YWNvbnRlY2V1"
    ]
  },
  {
    "id": "b1-noticias",
    "level": "B1",
    "unitId": "b1-listen-read",
    "unit": "Listen & read",
    "order": 2,
    "minutes": 15,
    "title": "As notícias — reading a short article",
    "titlePt": "Notícias",
    "skill": "read",
    "summary": "A newspaper paragraph, the verbs journalists love, and how to skim in Portuguese.",
    "goals": [
      "Spot the who/what/where",
      "Recognise journalistic past",
      "Guess unknown words from context"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YjEtbm90aWNpYXM6YSBjYW1hcmEgbXVuaWNpcGFs",
      "YjEtbm90aWNpYXM6Zm9pIGFudW5jaWFkbw==",
      "YjEtbm90aWNpYXM6c2VndW5kbyAvIGRlIGFjb3JkbyBjb20=",
      "YjEtbm90aWNpYXM6bm8gZW50YW50byAvIGFwZXNhciBkZQ==",
      "YjEtbm90aWNpYXM6b2JyYXMgLyBjb3J0ZXMgZGUgdHJhbnNpdG8=",
      "YjEtbm90aWNpYXM6YXVtZW50YXIgLyByZWR1emly",
      "YjEtbm90aWNpYXM6YWluZGEgbmFvIHNlIHNhYmU="
    ]
  },
  {
    "id": "b1-radio",
    "level": "B1",
    "unitId": "b1-listen-read",
    "unit": "Listen & read",
    "order": 3,
    "minutes": 15,
    "title": "Rádio — training the ear",
    "titlePt": "Antena",
    "skill": "listen",
    "summary": "A news-bulletin shape, filler words, and how to survive 90 seconds of RTP.",
    "goals": [
      "Catch the lead sentence",
      "Ignore filler (portanto, ou seja)",
      "Note one fact to retell"
    ],
    "image": "/scenes/radio.jpg",
    "vocabIds": [
      "YjEtcmFkaW86ZW0gZGVzdGFxdWU=",
      "YjEtcmFkaW86c2VndW5kbyBhcyB1bHRpbWFzIGluZm9ybWFjb2Vz",
      "YjEtcmFkaW86cG9ydGFudG8gLyBvdSBzZWph",
      "YjEtcmFkaW86Y29uZGljaW9uYWRvIC8gY29ydGFkbw==",
      "YjEtcmFkaW86cHJldmUtc2UgcXVl",
      "YjEtcmFkaW86YSBzZWd1aXI=",
      "YjEtcmFkaW86ZW0gZGlyZXRv"
    ]
  },
  {
    "id": "b1-livro",
    "level": "B1",
    "unitId": "b1-listen-read",
    "unit": "Listen & read",
    "order": 4,
    "minutes": 15,
    "title": "A primeira página — reading books",
    "titlePt": "Livros",
    "skill": "read",
    "summary": "How to start a Portuguese novel without drowning on page one.",
    "goals": [
      "Read a literary paragraph aloud",
      "Use context before the dictionary",
      "Keep a reading notebook"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YjEtbGl2cm86Y2hlaXJhciBh",
      "YjEtbGl2cm86YSBqYW5lbGEgLyBvIHF1aW50YWw=",
      "YjEtbGl2cm86YWluZGEgaG9qZQ==",
      "YjEtbGl2cm86cXVhc2UgLyBtYWw=",
      "YjEtbGl2cm86YSBsdXogLyBhIHNvbWJyYQ==",
      "YjEtbGl2cm86cG91Y28gYSBwb3Vjbw==",
      "YjEtbGl2cm86dW1hIGZyYXNl"
    ]
  },
  {
    "id": "b1-cultura",
    "level": "B1",
    "unitId": "b1-listen-read",
    "unit": "Listen & read",
    "order": 5,
    "minutes": 15,
    "title": "A cultura — fado, cinema e literatura",
    "titlePt": "A cultura",
    "skill": "mix",
    "summary": "Fado, Portuguese cinema, and the literary giants — the cultural references every conversation assumes.",
    "goals": [
      "Talk about fado: a fadista, o fado vadio, a saudade",
      "Name Portuguese filmmakers and actors you will hear about",
      "Recognise the big names of Portuguese literature"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YjEtY3VsdHVyYTpvIGZhZG8=",
      "YjEtY3VsdHVyYTphIGZhZGlzdGE=",
      "YjEtY3VsdHVyYTphIHNhdWRhZGU=",
      "YjEtY3VsdHVyYTpvIHJlYWxpemFkb3I=",
      "YjEtY3VsdHVyYTpvIGZpbG1lIC8gYSBsb25nYS1tZXRyYWdlbQ==",
      "YjEtY3VsdHVyYTpvIGVzY3JpdG9yIC8gYSBlc2NyaXRvcmE=",
      "YjEtY3VsdHVyYTpvIHByZW1pbyAvIG8gZ2FsYXJkYW8=",
      "YjEtY3VsdHVyYTphIG9icmE="
    ]
  },
  {
    "id": "b1-subjuntivo",
    "level": "B1",
    "unitId": "b1-nuance",
    "unit": "Nuance",
    "order": 5,
    "minutes": 15,
    "title": "Espero que — the conjuntivo",
    "titlePt": "Conjuntivo",
    "skill": "speak",
    "summary": "Wishes, doubts, and the little que that changes the verb.",
    "goals": [
      "Form present subjunctive of common verbs",
      "Use espero que / é possível que",
      "Hear it in real talk"
    ],
    "image": "/scenes/radio.jpg",
    "vocabIds": [
      "YjEtc3VianVudGl2bzplc3Blcm8gcXVl",
      "YjEtc3VianVudGl2bzplIHBvc3NpdmVsIHF1ZQ==",
      "YjEtc3VianVudGl2bzpkdXZpZG8gcXVl",
      "YjEtc3VianVudGl2bzpxdWVybyBxdWU=",
      "YjEtc3VianVudGl2bzplbWJvcmE=",
      "YjEtc3VianVudGl2bzpxdWUgY29ycmEgdHVkbyBiZW0=",
      "YjEtc3VianVudGl2bzp0YWx2ZXo="
    ]
  },
  {
    "id": "b1-familia",
    "level": "B1",
    "unitId": "b1-nuance",
    "unit": "Nuance",
    "order": 6,
    "minutes": 15,
    "title": "A família — structures and relationships at B1",
    "titlePt": "A família",
    "skill": "mix",
    "summary": "Beyond 'my brother': blended families, relationships, and the nuances of Portuguese family life.",
    "goals": [
      "Describe family structures: família nuclear, monoparental, recomposta",
      "Talk about relationships with nuance: estar próximo de…, dar-se bem com…",
      "Handle family gatherings and the vocabulary they need"
    ],
    "image": "/scenes/family-lunch.jpg",
    "vocabIds": [
      "YjEtZmFtaWxpYTphIGZhbWlsaWEgbnVjbGVhcg==",
      "YjEtZmFtaWxpYTphIGZhbWlsaWEgbW9ub3BhcmVudGFs",
      "YjEtZmFtaWxpYTphIGZhbWlsaWEgcmVjb21wb3N0YQ==",
      "YjEtZmFtaWxpYTpvIG1laW8taXJtYW8gLyBhIG1laWEtaXJtYQ==",
      "YjEtZmFtaWxpYTpvIHBhZHJhc3RvIC8gYSBtYWRyYXN0YQ==",
      "YjEtZmFtaWxpYTpkYXItc2UgYmVtIGNvbQ==",
      "YjEtZmFtaWxpYTplc3RhciBwcm94aW1vIGRl",
      "YjEtZmFtaWxpYTphIHNvZ3JhIC8gbyBzb2dybw=="
    ]
  },
  {
    "id": "b1-planos-sonhos",
    "level": "B1",
    "unitId": "b1-nuance",
    "unit": "Nuance",
    "order": 7,
    "minutes": 15,
    "title": "Planos e sonhos — future plans and hypotheses",
    "titlePt": "Planos e sonhos",
    "skill": "mix",
    "summary": "The future tense, the conditional, and how to talk about dreams, hypotheses, and 'if I were you'.",
    "goals": [
      "Use the future tense: falarei, serei, terei",
      "Use the conditional for hypotheses: gostaria, seriam, poderíamos",
      "Talk about dreams and plans: sonho em…, espero…"
    ],
    "image": "/scenes/miradouro.jpg",
    "vocabIds": [
      "YjEtcGxhbm9zLXNvbmhvczpvIHNvbmhv",
      "YjEtcGxhbm9zLXNvbmhvczpvIHBsYW5vIC8gYSBpbnRlbmNhbw==",
      "YjEtcGxhbm9zLXNvbmhvczplc3Blcm8gcXVl",
      "YjEtcGxhbm9zLXNvbmhvczpnb3N0YXJpYSBkZQ==",
      "YjEtcGxhbm9zLXNvbmhvczpzZSBldSBwdWRlc3Nl",
      "YjEtcGxhbm9zLXNvbmhvczp1bSBkaWE=",
      "YjEtcGxhbm9zLXNvbmhvczphIGhpcG90ZXNl",
      "YjEtcGxhbm9zLXNvbmhvczpyZWFsaXphciAvIGNvbmNyZXRpemFy"
    ]
  },
  {
    "id": "b1-trabalho-serio",
    "level": "B1",
    "unitId": "b1-work",
    "unit": "Work",
    "order": 1,
    "minutes": 15,
    "title": "Work for real — the interview and the formal email",
    "titlePt": "O trabalho a sério",
    "skill": "mix",
    "summary": "The entrevista de emprego, the CV words, the contrato de trabalho, and a formal email that opens Exmo. Senhor and closes com os melhores cumprimentos.",
    "goals": [
      "Run the entrevista de emprego (pair with the entrevista Scene, #172)",
      "Use CV vocabulary: candidato, currículo, experiência",
      "Talk the contrato de trabalho and o salário",
      "Write a formal email: Exmo. Senhor… cumprimentos"
    ],
    "image": "/scenes/office.jpg",
    "vocabIds": [
      "YjEtdHJhYmFsaG8tc2VyaW86YSBlbnRyZXZpc3RhIGRlIGVtcHJlZ28=",
      "YjEtdHJhYmFsaG8tc2VyaW86byBjYW5kaWRhdG8gLyBhIGNhbmRpZGF0YQ==",
      "YjEtdHJhYmFsaG8tc2VyaW86byBjdXJyaWN1bG8gLyBvIGN2",
      "YjEtdHJhYmFsaG8tc2VyaW86YSBleHBlcmllbmNpYSBwcm9maXNzaW9uYWw=",
      "YjEtdHJhYmFsaG8tc2VyaW86byBjb250cmF0byBkZSB0cmFiYWxobw==",
      "YjEtdHJhYmFsaG8tc2VyaW86byBzYWxhcmlv",
      "YjEtdHJhYmFsaG8tc2VyaW86ZXhtbyBzZW5ob3IgLyBleG1hIHNlbmhvcmE=",
      "YjEtdHJhYmFsaG8tc2VyaW86Y29tIG9zIG1lbGhvcmVzIGN1bXByaW1lbnRvcw=="
    ]
  },
  {
    "id": "b1-bula",
    "level": "B1",
    "unitId": "b1-life",
    "unit": "Out in life",
    "order": 1,
    "minutes": 15,
    "title": "A bula — reading a medicine leaflet",
    "titlePt": "A bula",
    "skill": "read",
    "summary": "The leaflet inside every medicine box: posologia, contraindicações and efeitos secundários, in the imperative.",
    "goals": [
      "Read a bula without panic: composição, posologia, contraindicações, efeitos secundários",
      "Understand the imperative dose lines (tome…, não tome…)",
      "Ask the pharmacist the two questions that matter"
    ],
    "image": "/scenes/farmacia.jpg",
    "vocabIds": [
      "YjEtYnVsYTphIGJ1bGE=",
      "YjEtYnVsYTphIHBvc29sb2dpYQ==",
      "YjEtYnVsYTphIGNvbnRyYWluZGljYWNhbw==",
      "YjEtYnVsYTpvcyBlZmVpdG9zIHNlY3VuZGFyaW9z",
      "YjEtYnVsYTpvIGNvbXByaW1pZG8=",
      "YjEtYnVsYTphIGRvc2U=",
      "YjEtYnVsYTpvIGVzdG9tYWdvIHZhemlv"
    ]
  },
  {
    "id": "b1-predio",
    "level": "B1",
    "unitId": "b1-life",
    "unit": "Out in life",
    "order": 2,
    "minutes": 15,
    "title": "O prédio — neighbours, the condomínio and a polite complaint",
    "titlePt": "O prédio",
    "skill": "mix",
    "summary": "Living in a Portuguese apartment block: the condomínio, a administração, obras, barulho — and how to complain politely.",
    "goals": [
      "Talk about o condomínio, a administração and o porteiro",
      "Report obras and barulho without starting a war",
      "Write a polite complaint: venho por este meio…"
    ],
    "image": "/scenes/stairwell.jpg",
    "vocabIds": [
      "YjEtcHJlZGlvOm8gcHJlZGlv",
      "YjEtcHJlZGlvOm8gY29uZG9taW5pbw==",
      "YjEtcHJlZGlvOmEgYWRtaW5pc3RyYWNhbw==",
      "YjEtcHJlZGlvOm8gcG9ydGVpcm8=",
      "YjEtcHJlZGlvOmFzIG9icmFz",
      "YjEtcHJlZGlvOm8gYmFydWxobw==",
      "YjEtcHJlZGlvOmEgcmVjbGFtYWNhbw==",
      "YjEtcHJlZGlvOmEgcmV1bmlhbyBkZSBjb25kb21pbmlv"
    ]
  },
  {
    "id": "b1-ambiente",
    "level": "B1",
    "unitId": "b1-life",
    "unit": "Out in life",
    "order": 3,
    "minutes": 15,
    "title": "O ambiente — reciclagem, incêndios e seca",
    "titlePt": "O ambiente",
    "skill": "mix",
    "summary": "The ecoponto, separating rubbish, summer wildfires and drought — the environment words in the Portuguese news.",
    "goals": [
      "Name the ecopontos and what goes in each colour",
      "Talk about incêndios and seca in the news",
      "Use é preciso / há que + infinitive for what must be done"
    ],
    "image": "/scenes/miradouro.jpg",
    "vocabIds": [
      "YjEtYW1iaWVudGU6byBlY29wb250bw==",
      "YjEtYW1iaWVudGU6YSByZWNpY2xhZ2Vt",
      "YjEtYW1iaWVudGU6c2VwYXJhciBvIGxpeG8=",
      "YjEtYW1iaWVudGU6byBpbmNlbmRpbw==",
      "YjEtYW1iaWVudGU6YSBzZWNh",
      "YjEtYW1iaWVudGU6byBjbGltYQ==",
      "YjEtYW1iaWVudGU6YSB2YWdhIGRlIGNhbG9y",
      "YjEtYW1iaWVudGU6YSBwcm90ZWNhbyBjaXZpbA=="
    ]
  },
  {
    "id": "b1-saude-sns",
    "level": "B1",
    "unitId": "b1-life",
    "unit": "Out in life",
    "order": 4,
    "minutes": 15,
    "title": "O SNS — navigating the health system",
    "titlePt": "O SNS",
    "skill": "mix",
    "summary": "The Serviço Nacional de Saúde: hospitals, urgências, the médico de família, and how referrals work.",
    "goals": [
      "Understand the SNS structure: centro de saúde → hospital → especialidade",
      "Know when to use urgências vs SNS 24 vs the médico de família",
      "Read a referral (a referenciação) and book an especialidade"
    ],
    "image": "/scenes/centro-saude.jpg",
    "vocabIds": [
      "YjEtc2F1ZGUtc25zOm8gc25zIChzZXJ2aWNvIG5hY2lvbmFsIGRlIHNhdWRlKQ==",
      "YjEtc2F1ZGUtc25zOm8gbWVkaWNvIGRlIGZhbWlsaWE=",
      "YjEtc2F1ZGUtc25zOmEgcmVmZXJlbmNpYWNhbw==",
      "YjEtc2F1ZGUtc25zOmEgY29uc3VsdGEgZGUgZXNwZWNpYWxpZGFkZQ==",
      "YjEtc2F1ZGUtc25zOmFzIHVyZ2VuY2lhcw==",
      "YjEtc2F1ZGUtc25zOm8gaW50ZXJuYW1lbnRv",
      "YjEtc2F1ZGUtc25zOmEgbGlzdGEgZGUgZXNwZXJh",
      "YjEtc2F1ZGUtc25zOm8gbnVtZXJvIGRlIHV0ZW50ZQ=="
    ]
  },
  {
    "id": "b1-viajar",
    "level": "B1",
    "unitId": "b1-life",
    "unit": "Out in life",
    "order": 5,
    "minutes": 15,
    "title": "Viajar por Portugal — regions and recommendations",
    "titlePt": "Viajar",
    "skill": "mix",
    "summary": "Travel beyond Lisbon: the Alentejo, the Algarve, the Douro, the islands — and how to ask for recommendations.",
    "goals": [
      "Name the main regions of Portugal and what each is known for",
      "Ask for and give travel recommendations: aconselho…, recomendo…, vale a pena…",
      "Talk about transport between regions"
    ],
    "image": "/scenes/street.jpg",
    "vocabIds": [
      "YjEtdmlhamFyOm8gYWxlbnRlam8=",
      "YjEtdmlhamFyOm8gYWxnYXJ2ZQ==",
      "YjEtdmlhamFyOm8gZG91cm8=",
      "YjEtdmlhamFyOmEgaWxoYSAvIG9zIGFjb3JlcyAvIGEgbWFkZWlyYQ==",
      "YjEtdmlhamFyOmFjb25zZWxoYXIgLyByZWNvbWVuZGFy",
      "YjEtdmlhamFyOnZhbGUgYSBwZW5h",
      "YjEtdmlhamFyOmEgcGFpc2FnZW0=",
      "YjEtdmlhamFyOm8gYWxvamFtZW50bw=="
    ]
  },
  {
    "id": "b1-consumo",
    "level": "B1",
    "unitId": "b1-life",
    "unit": "Out in life",
    "order": 6,
    "minutes": 15,
    "title": "O consumo — consumer rights and complaints",
    "titlePt": "O consumo",
    "skill": "mix",
    "summary": "Consumer rights in Portugal: guarantees, returns, the Livro de Reclamações, and how to assert yourself.",
    "goals": [
      "Know your rights: a garantia, a troca, o reembolso",
      "Use the Livro de Reclamações (official complaints book)",
      "Write and speak a formal consumer complaint"
    ],
    "image": "/scenes/market.jpg",
    "vocabIds": [
      "YjEtY29uc3VtbzphIGdhcmFudGlh",
      "YjEtY29uc3VtbzphIHRyb2Nh",
      "YjEtY29uc3VtbzpvIHJlZW1ib2xzbw==",
      "YjEtY29uc3VtbzpvIGxpdnJvIGRlIHJlY2xhbWFjb2Vz",
      "YjEtY29uc3VtbzphIGRldm9sdWNhbw==",
      "YjEtY29uc3VtbzpvIGRlZmVpdG8gLyBvIGRlZmVpdG8gZGUgZmFicmljbw==",
      "YjEtY29uc3VtbzphIGZhdHVyYSAvIG8gdGFsYW8=",
      "YjEtY29uc3VtbzphIGFzYWU="
    ]
  },
  {
    "id": "b1-tecnologia",
    "level": "B1",
    "unitId": "b1-life",
    "unit": "Out in life",
    "order": 7,
    "minutes": 15,
    "title": "A tecnologia — apps and digital Portugal",
    "titlePt": "A tecnologia",
    "skill": "mix",
    "summary": "MB Way, the gov apps, online banking, and the digital services every resident in Portugal uses.",
    "goals": [
      "Use MB Way and multibanco app vocabulary",
      "Navigate digital public services: Portal das Finanças, Segurança Social Direta",
      "Talk about apps, updates, and digital problems"
    ],
    "image": "/scenes/texting.jpg",
    "vocabIds": [
      "YjEtdGVjbm9sb2dpYTpvIG1iIHdheQ==",
      "YjEtdGVjbm9sb2dpYTphIGFwbGljYWNhbyAvIGEgYXBw",
      "YjEtdGVjbm9sb2dpYTphY3R1YWxpemFyIC8gYSBhdHVhbGl6YWNhbw==",
      "YjEtdGVjbm9sb2dpYTpvIHV0aWxpemFkb3IgLyBvIG5vbWUgZGUgdXRpbGl6YWRvcg==",
      "YjEtdGVjbm9sb2dpYTphIHBhbGF2cmEtcGFzc2U=",
      "YjEtdGVjbm9sb2dpYTpvIHBvcnRhbCBkYXMgZmluYW5jYXM=",
      "YjEtdGVjbm9sb2dpYTphIHNlZ3VyYW5jYSBzb2NpYWwgZGlyZXRh",
      "YjEtdGVjbm9sb2dpYTpkZXNjYXJyZWdhciAvIGNhcnJlZ2Fy"
    ]
  },
  {
    "id": "b2-saudade",
    "level": "B2",
    "unitId": "b2-fluent",
    "unit": "Fluency",
    "order": 1,
    "minutes": 15,
    "title": "Saudade — talking about feeling",
    "titlePt": "Saudade",
    "skill": "speak",
    "summary": "The famous word, plus the ordinary ones people actually use for missing, longing, and being fine.",
    "goals": [
      "Use saudade without cliché",
      "Name feelings precisely",
      "Respond to how are you at B2"
    ],
    "image": "/scenes/radio.jpg",
    "vocabIds": [
      "YjItc2F1ZGFkZTp0ZXIgc2F1ZGFkZXMgZGU=",
      "YjItc2F1ZGFkZTp0ZW5obyBwZW5h",
      "YjItc2F1ZGFkZTplc3RvdSBmYXJ0byBkZQ==",
      "YjItc2F1ZGFkZTpmYXotbWUgY29uZnVzYW8=",
      "YjItc2F1ZGFkZTphLXZvbnRhZGU=",
      "YjItc2F1ZGFkZTpjb21vdmVudGUgLyBiYW5hbA==",
      "YjItc2F1ZGFkZTpuYW8gZSBmYWNpbCBkZSBleHBsaWNhcg=="
    ]
  },
  {
    "id": "b2-pessoa",
    "level": "B2",
    "unitId": "b2-fluent",
    "unit": "Fluency",
    "order": 2,
    "minutes": 18,
    "title": "Pessoa — a page of literature",
    "titlePt": "Pessoa",
    "skill": "read",
    "summary": "A short encounter with Fernando Pessoa: heteronyms, Lisbon, and reading aloud.",
    "goals": [
      "Read a compact literary extract",
      "Talk about a writer in Portuguese",
      "Keep unknown words in their sentences"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YjItcGVzc29hOmEgcGF0cmlh",
      "YjItcGVzc29hOm8gaGV0ZXJvbmltbw==",
      "YjItcGVzc29hOm8gb2xoYXI=",
      "YjItcGVzc29hOm1lc21vIGFzc2lt",
      "YjItcGVzc29hOnZhbGUgYSBwZW5h",
      "YjItcGVzc29hOmVtIHZveiBhbHRh",
      "YjItcGVzc29hOnVtYSBsaW5oYQ=="
    ]
  },
  {
    "id": "b2-debate",
    "level": "B2",
    "unitId": "b2-fluent",
    "unit": "Fluency",
    "order": 3,
    "minutes": 15,
    "title": "Discordo — disagreeing well",
    "titlePt": "Debate",
    "skill": "speak",
    "summary": "City life, housing, tourism: how to take a position without burning the table.",
    "goals": [
      "Concede, then contrast",
      "Use hedging",
      "Close a disagreement cleanly"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YjItZGViYXRlOmNvbmNvcmRvIC8gZGlzY29yZG8=",
      "YjItZGViYXRlOnBvciB1bSBsYWRvIC8gcG9yIG91dHJv",
      "YjItZGViYXRlOmVtIHBhcnRlIC8gZGUgdG9kbw==",
      "YjItZGViYXRlOmhhIHF1ZW0gZGlnYSBxdWU=",
      "YjItZGViYXRlOm8gcXVlIGVzdGEgZW0gY2F1c2E=",
      "YjItZGViYXRlOmFpbmRhIGFzc2lt",
      "YjItZGViYXRlOnZhbW9zIGRlaXhhciBpc3Nv"
    ]
  },
  {
    "id": "b2-rua",
    "level": "B2",
    "unitId": "b2-fluent",
    "unit": "Fluency",
    "order": 4,
    "minutes": 12,
    "title": "Na rua — small talk that holds",
    "titlePt": "Na rua",
    "skill": "speak",
    "summary": "Twenty durable lines for counters, queues, neighbours, and the radio of daily life.",
    "goals": [
      "Keep a 3-minute chat going",
      "Use fillers as a native does",
      "Exit a conversation politely"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YjItcnVhOmNvbnRlLW1lIGxh",
      "YjItcnVhOm9saGUgLyB2ZWphIGxh",
      "YjItcnVhOmVzdGEgYmVtIHZpc3Rv",
      "YjItcnVhOmphIGFnb3Jh",
      "YjItcnVhOmFudGVzIHF1ZSBtZSBlc3F1ZWNh",
      "YjItcnVhOmZpY28gcG9yIGFxdWk=",
      "YjItcnVhOmZvaSB1bSBnb3N0bw=="
    ]
  },
  {
    "id": "b2-negociar",
    "level": "B2",
    "unitId": "b2-fluent",
    "unit": "Fluency",
    "order": 5,
    "minutes": 15,
    "title": "Negociar — planning something together",
    "titlePt": "Negociar",
    "skill": "speak",
    "summary": "Propose, object, concede: how two people build one plan — the DIPLE Part II skill in everyday life.",
    "goals": [
      "Propose with e se…? / que tal…? / podemos…",
      "Object softly: tenho dúvidas, não me parece…",
      "Concede and close: pronto, ficamos assim"
    ],
    "image": "/scenes/shared-table.jpg",
    "vocabIds": [
      "YjItbmVnb2NpYXI6c3VnZXJpciAvIHByb3Bvcg==",
      "YjItbmVnb2NpYXI6cXVlIHRhbCAvIGUgc2U=",
      "YjItbmVnb2NpYXI6bmFvIG1lIHBhcmVjZQ==",
      "YjItbmVnb2NpYXI6dGVuaG8gZHV2aWRhcw==",
      "YjItbmVnb2NpYXI6cHJlZmlybyAvIGFudGVzIGRvIHF1ZQ==",
      "YjItbmVnb2NpYXI6Y29uY2VkbyAvIGFjZWl0bw==",
      "YjItbmVnb2NpYXI6ZmljYW1vcyBhc3NpbSAvIGVzdGEgY29tYmluYWRv"
    ]
  },
  {
    "id": "b2-habitacao",
    "level": "B2",
    "unitId": "b2-life",
    "unit": "Life admin",
    "order": 1,
    "minutes": 16,
    "title": "Renting, contracts, tenant rights",
    "titlePt": "A habitação",
    "skill": "mix",
    "summary": "Finding a house, reading a contrato de arrendamento, knowing your rights as a tenant.",
    "goals": [
      "Understand the key clauses of a rental contract",
      "Report a problem to the senhorio",
      "Know where to turn when something goes wrong"
    ],
    "image": "/scenes/doorway.jpg",
    "vocabIds": [
      "YjItaGFiaXRhY2FvOm8gY29udHJhdG8gZGUgYXJyZW5kYW1lbnRv",
      "YjItaGFiaXRhY2FvOmEgcmVuZGE=",
      "YjItaGFiaXRhY2FvOmEgY2F1Y2Fv",
      "YjItaGFiaXRhY2FvOm8gc2VuaG9yaW8gLyBhIHNlbmhvcmlh",
      "YjItaGFiaXRhY2FvOmEgZHVyYWNhbyBkbyBjb250cmF0bw==",
      "YjItaGFiaXRhY2FvOmFzIG9icmFz",
      "YjItaGFiaXRhY2FvOmRlbnVuY2lhciBvIGNvbnRyYXRv"
    ]
  },
  {
    "id": "b2-saude",
    "level": "B2",
    "unitId": "b2-life",
    "unit": "Life admin",
    "order": 2,
    "minutes": 15,
    "title": "The SNS, the centro de saúde, the seguro",
    "titlePt": "A saúde",
    "skill": "mix",
    "summary": "Navigating Portuguese healthcare: booking, symptoms, insurance, and the farmácia.",
    "goals": [
      "Book and change a consulta at the centro de saúde",
      "Describe symptoms clearly",
      "Understand what the seguro de saúde covers"
    ],
    "image": "/scenes/centro-saude.jpg",
    "vocabIds": [
      "YjItc2F1ZGU6byBtZWRpY28gZGUgZmFtaWxpYQ==",
      "YjItc2F1ZGU6YSBjb25zdWx0YQ==",
      "YjItc2F1ZGU6byB1dGVudGU=",
      "YjItc2F1ZGU6YSByZWNlaXRh",
      "YjItc2F1ZGU6byBzZWd1cm8gZGUgc2F1ZGU=",
      "YjItc2F1ZGU6bWFyY2FyIC8gZGVzbWFyY2Fy",
      "YjItc2F1ZGU6b3Mgc2ludG9tYXM="
    ]
  },
  {
    "id": "b2-educacao",
    "level": "B2",
    "unitId": "b2-life",
    "unit": "Life admin",
    "order": 3,
    "minutes": 15,
    "title": "Schools, universities, and recognition",
    "titlePt": "A educação",
    "skill": "read",
    "summary": "The Portuguese education system: from a escola básica to reconhecimento de diplomas.",
    "goals": [
      "Understand the stages of the PT education system",
      "Read a school notice or university email",
      "Ask about diploma recognition"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YjItZWR1Y2FjYW86byBlbnNpbm8gYmFzaWNv",
      "YjItZWR1Y2FjYW86byBlbnNpbm8gc2VjdW5kYXJpbw==",
      "YjItZWR1Y2FjYW86byBlbnNpbm8gc3VwZXJpb3I=",
      "YjItZWR1Y2FjYW86YSB1bml2ZXJzaWRhZGUgLyBvIHBvbGl0ZWNuaWNv",
      "YjItZWR1Y2FjYW86byByZWNvbmhlY2ltZW50byBkZSBkaXBsb21hcw==",
      "YjItZWR1Y2FjYW86YSBwcm9waW5h",
      "YjItZWR1Y2FjYW86YSBib2xzYSBkZSBlc3R1ZG8="
    ]
  },
  {
    "id": "b2-legal",
    "level": "B2",
    "unitId": "b2-life",
    "unit": "Life admin",
    "order": 4,
    "minutes": 15,
    "title": "Documents, appointments, procedures",
    "titlePt": "A burocracia",
    "skill": "mix",
    "summary": "Facing the Portuguese state: the repartição, the senha, the prazo, and the documento que falta.",
    "goals": [
      "Understand a repartição visit from senha to counter",
      "Ask about prazo and missing documents",
      "Follow up on a pending application"
    ],
    "image": "/scenes/ticket.jpg",
    "vocabIds": [
      "YjItbGVnYWw6YSByZXBhcnRpY2Fv",
      "YjItbGVnYWw6YSBzZW5oYQ==",
      "YjItbGVnYWw6byBmdW5jaW9uYXJpbw==",
      "YjItbGVnYWw6byBmb3JtdWxhcmlv",
      "YjItbGVnYWw6byBwcmF6bw==",
      "YjItbGVnYWw6YSB0YXhh",
      "YjItbGVnYWw6byBjb21wcm92YXRpdm8="
    ]
  },
  {
    "id": "b2-tecnologia",
    "level": "B2",
    "unitId": "b2-life",
    "unit": "Life admin",
    "order": 5,
    "minutes": 14,
    "title": "Digital life, privacy, and the screen",
    "titlePt": "A tecnologia",
    "skill": "speak",
    "summary": "Talking about technology and society at B2: privacy, screens, and the digital divide.",
    "goals": [
      "Discuss privacy concerns in Portuguese",
      "Describe your digital habits",
      "Take a position on technology in society"
    ],
    "image": "/scenes/texting.jpg",
    "vocabIds": [
      "YjItdGVjbm9sb2dpYTphIHByaXZhY2lkYWRl",
      "YjItdGVjbm9sb2dpYTpvcyBkYWRvcyBwZXNzb2Fpcw==",
      "YjItdGVjbm9sb2dpYTpvIHRlbXBvIGRlIGVjcmE=",
      "YjItdGVjbm9sb2dpYTphIHJlZGUgc29jaWFs",
      "YjItdGVjbm9sb2dpYTphIGRlcGVuZGVuY2lh",
      "YjItdGVjbm9sb2dpYTphIGxpdGVyYWNpYSBkaWdpdGFs",
      "YjItdGVjbm9sb2dpYTpkZXNsaWdhciAvIGRlc2NvbmVjdGFy"
    ]
  },
  {
    "id": "c1-antena",
    "level": "C1",
    "unitId": "c1-speed",
    "unit": "At speed",
    "order": 1,
    "minutes": 16,
    "title": "The bulletin at speed",
    "titlePt": "O boletim",
    "skill": "listen",
    "summary": "A news read at the speed of the kitchen radio. Three facts. No rewind as a habit.",
    "goals": [
      "Catch the lead without a transcript",
      "Hold a number, a place, a stance",
      "Say what you heard, not every word"
    ],
    "image": "/scenes/radio.jpg",
    "vocabIds": [
      "YzEtYW50ZW5hOm8gYm9sZXRpbQ==",
      "YzEtYW50ZW5hOmFkbWl0aXI=",
      "YzEtYW50ZW5hOnJldmVy",
      "YzEtYW50ZW5hOm8gcGFjb3Rl",
      "YzEtYW50ZW5hOmVtIHZpZ29y",
      "YzEtYW50ZW5hOmFvIHF1ZSB0dWRvIGluZGljYQ==",
      "YzEtYW50ZW5hOnNlbSBtYWlzIHBvcm1lbm9yZXM="
    ]
  },
  {
    "id": "c1-cronica",
    "level": "C1",
    "unitId": "c1-speed",
    "unit": "At speed",
    "order": 2,
    "minutes": 18,
    "title": "A column, not a page",
    "titlePt": "A crónica",
    "skill": "read",
    "summary": "A Lisbon crónica at column length: irony, a tram, a city that argues with itself.",
    "goals": [
      "Read five paragraphs without translating each line",
      "Catch the turn in the last paragraph",
      "Keep unknown words inside their sentences"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YzEtY3JvbmljYTphIGNyb25pY2E=",
      "YzEtY3JvbmljYTp0ZWltYXI=",
      "YzEtY3JvbmljYTpvIHJlY3Vv",
      "YzEtY3JvbmljYTphIHByaW1laXJhIHZpc3Rh",
      "YzEtY3JvbmljYTpubyBmdW5kbw==",
      "YzEtY3JvbmljYTp1bSBsdWdhci1jb211bQ==",
      "YzEtY3JvbmljYTpuYW8gZGVpeGEgZGUgc2Vy"
    ]
  },
  {
    "id": "c1-discussao",
    "level": "C1",
    "unitId": "c1-speed",
    "unit": "At speed",
    "order": 3,
    "minutes": 16,
    "title": "Stay in the argument",
    "titlePt": "A mesa",
    "skill": "speak",
    "summary": "A table that turns political. Concede. Hedge. Disagree. Don't leave.",
    "goals": [
      "Use ainda que / mesmo que without sounding like a textbook",
      "Quote a view you don't own: há quem diga",
      "Exit without slamming the door"
    ],
    "image": "/scenes/tram.jpg",
    "vocabIds": [
      "YzEtZGlzY3Vzc2FvOmFpbmRhIHF1ZQ==",
      "YzEtZGlzY3Vzc2FvOnBvciBtYWlzIHF1ZQ==",
      "YzEtZGlzY3Vzc2FvOm5hbyBkaXNjdXRvIGlzc28=",
      "YzEtZGlzY3Vzc2FvOmlzc28gZSBvdXRyYSBjb252ZXJzYQ==",
      "YzEtZGlzY3Vzc2FvOnRlbmhvIGFzIG1pbmhhcyBkdXZpZGFz",
      "YzEtZGlzY3Vzc2FvOmRlaXhhLW1lIGFjYWJhcg==",
      "YzEtZGlzY3Vzc2FvOnBvZGVtb3MgZmljYXIgcG9yIGFxdWk="
    ]
  },
  {
    "id": "c1-literaria",
    "level": "C1",
    "unitId": "c1-depth",
    "unit": "Depth",
    "order": 1,
    "minutes": 18,
    "title": "Reading between the lines",
    "titlePt": "A leitura literária",
    "skill": "read",
    "summary": "Poetry and fiction at C1: voice, subtext, and the sentence that does two things at once.",
    "goals": [
      "Identify the narrative voice and its distance",
      "Read a sentence on two levels at once",
      "Say what a text implies without quoting it"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YzEtbGl0ZXJhcmlhOmEgdm96IG5hcnJhdGl2YQ==",
      "YzEtbGl0ZXJhcmlhOm8gc3VidGV4dG8=",
      "YzEtbGl0ZXJhcmlhOmZpY2FyIG5vIGFy",
      "YzEtbGl0ZXJhcmlhOm5hcyBlbnRyZWxpbmhhcw==",
      "YzEtbGl0ZXJhcmlhOmEgYW1iaWd1aWRhZGU=",
      "YzEtbGl0ZXJhcmlhOm8gdG9t",
      "YzEtbGl0ZXJhcmlhOnN1YmVudGVuZGVy"
    ]
  },
  {
    "id": "c1-escrita-formal",
    "level": "C1",
    "unitId": "c1-depth",
    "unit": "Depth",
    "order": 2,
    "minutes": 18,
    "title": "The essay, the report, the opinion piece",
    "titlePt": "A escrita formal",
    "skill": "mix",
    "summary": "Formal writing at C1: thesis, concession, and the sentence that earns its place.",
    "goals": [
      "State a thesis and defend it in three moves",
      "Concede a point without losing your own",
      "Close an argument without repeating yourself"
    ],
    "image": "/scenes/office.jpg",
    "vocabIds": [
      "YzEtZXNjcml0YS1mb3JtYWw6YSB0ZXNl",
      "YzEtZXNjcml0YS1mb3JtYWw6YSBjb25jZXNzYW8=",
      "YzEtZXNjcml0YS1mb3JtYWw6YSByZWZ1dGFjYW8=",
      "YzEtZXNjcml0YS1mb3JtYWw6YXBlc2FyIGRlIC8gbmFvIG9ic3RhbnRl",
      "YzEtZXNjcml0YS1mb3JtYWw6cG9yIGNvbnNlcXVlbmNpYQ==",
      "YzEtZXNjcml0YS1mb3JtYWw6ZW0gc3VtYQ==",
      "YzEtZXNjcml0YS1mb3JtYWw6c3VzdGVudGFyLXNl"
    ]
  },
  {
    "id": "c1-filosofia",
    "level": "C1",
    "unitId": "c1-depth",
    "unit": "Depth",
    "order": 3,
    "minutes": 16,
    "title": "Abstract concepts, ethics, the seminar room",
    "titlePt": "A discussão filosófica",
    "skill": "speak",
    "summary": "Discussing justice, freedom, and doubt at C1 — without sounding like a translation.",
    "goals": [
      "Name abstract concepts precisely",
      "Position yourself on an ethical question",
      "Doubt without collapsing the conversation"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YzEtZmlsb3NvZmlhOmEganVzdGljYQ==",
      "YzEtZmlsb3NvZmlhOmEgbGliZXJkYWRl",
      "YzEtZmlsb3NvZmlhOmEgcmVzcG9uc2FiaWxpZGFkZQ==",
      "YzEtZmlsb3NvZmlhOm8gbGl2cmUtYXJiaXRyaW8=",
      "YzEtZmlsb3NvZmlhOnBvciBlbSBjYXVzYQ==",
      "YzEtZmlsb3NvZmlhOmVtIHVsdGltYSBhbmFsaXNl",
      "YzEtZmlsb3NvZmlhOnN1c3BlbmRlciBvIGp1aXpv"
    ]
  },
  {
    "id": "c1-profissional",
    "level": "C1",
    "unitId": "c1-depth",
    "unit": "Depth",
    "order": 4,
    "minutes": 16,
    "title": "The meeting, the email, the difficult conversation",
    "titlePt": "O contexto profissional",
    "skill": "speak",
    "summary": "Workplace Portuguese at C1: run a reunião, write a formal email, disagree with your chefe.",
    "goals": [
      "Open and close a formal meeting",
      "Write an email that does not need a follow-up",
      "Disagree upward without burning the relationship"
    ],
    "image": "/scenes/office.jpg",
    "vocabIds": [
      "YzEtcHJvZmlzc2lvbmFsOmEgb3JkZW0gZGUgdHJhYmFsaG9z",
      "YzEtcHJvZmlzc2lvbmFsOm8gcG9udG8=",
      "YzEtcHJvZmlzc2lvbmFsOmEgcGVyc3BldGl2YQ==",
      "YzEtcHJvZmlzc2lvbmFsOmZpY291IGRlY2lkaWRvIHF1ZQ==",
      "YzEtcHJvZmlzc2lvbmFsOmRhciBzZWd1aW1lbnRvIGE=",
      "YzEtcHJvZmlzc2lvbmFsOmEgYXRlbmNhbyBkZQ==",
      "YzEtcHJvZmlzc2lvbmFsOnNlbSBvdXRybyBhc3N1bnRv"
    ]
  },
  {
    "id": "c1-media",
    "level": "C1",
    "unitId": "c1-depth",
    "unit": "Depth",
    "order": 5,
    "minutes": 16,
    "title": "Reading the news against the grain",
    "titlePt": "A literacia mediática",
    "skill": "read",
    "summary": "Media literacy at C1: spotting bias, rhetoric, and the loaded headline.",
    "goals": [
      "Identify loaded language in a headline",
      "Distinguish news from opinion",
      "Name the rhetorical move being used"
    ],
    "image": "/scenes/radio.jpg",
    "vocabIds": [
      "YzEtbWVkaWE6YSBtYW5jaGV0ZQ==",
      "YzEtbWVkaWE6Y2FycmVnYWRvIC8gdGVuZGVuY2lvc28=",
      "YzEtbWVkaWE6YSBmb250ZQ==",
      "YzEtbWVkaWE6byB0aXR1bG8gc2Vuc2FjaW9uYWxpc3Rh",
      "YzEtbWVkaWE6ZGlzdGluZ3VpciBmYWN0byBkZSBvcGluaWFv",
      "YzEtbWVkaWE6YSByZXRvcmljYQ==",
      "YzEtbWVkaWE6bGVyIG5hcyBlbnRyZWxpbmhhcw=="
    ]
  },
  {
    "id": "c2-literaria",
    "level": "C2",
    "unitId": "c2-language",
    "unit": "The language itself",
    "order": 1,
    "minutes": 18,
    "title": "The architecture of the unsaid",
    "titlePt": "A análise literária",
    "skill": "read",
    "summary": "A literary passage at C2: subtext, narrative voice, the sentence that withholds as much as it says.",
    "goals": [
      "Track a narrative voice that refuses to settle",
      "Catch irony carried by register, not by word choice",
      "Hold a long periodic sentence without losing the main clause"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YzItbGl0ZXJhcmlhOm8gc3VidGV4dG8=",
      "YzItbGl0ZXJhcmlhOmEgdm96IG5hcnJhdGl2YQ==",
      "YzItbGl0ZXJhcmlhOmVudHJlbGluaGFz",
      "YzItbGl0ZXJhcmlhOmEgcmV0aWNlbmNpYQ==",
      "YzItbGl0ZXJhcmlhOnN1YmVudGVuZGVy",
      "YzItbGl0ZXJhcmlhOm8gbmFvLWRpdG8=",
      "YzItbGl0ZXJhcmlhOmEgYW1iaWd1aWRhZGU="
    ]
  },
  {
    "id": "c2-filosofica",
    "level": "C2",
    "unitId": "c2-language",
    "unit": "The language itself",
    "order": 2,
    "minutes": 20,
    "title": "Arguing about arguing",
    "titlePt": "O discurso filosófico",
    "skill": "speak",
    "summary": "A philosophical seminar at C2: define your terms, concede the strong point, sharpen the disagreement.",
    "goals": [
      "Define a term before using it in anger",
      "Concede the strongest opposing point without surrendering",
      "Use the subjunctive to frame hypothesis, not doubt"
    ],
    "image": "/scenes/shared-table.jpg",
    "vocabIds": [
      "YzItZmlsb3NvZmljYTpjb252ZW0=",
      "YzItZmlsb3NvZmljYTpvIHByZXNzdXBvc3Rv",
      "YzItZmlsb3NvZmljYTphIHByZW1pc3Nh",
      "YzItZmlsb3NvZmljYTpwcmVzc3Vwb3I=",
      "YzItZmlsb3NvZmljYTphIGZhbGFjaWE=",
      "YzItZmlsb3NvZmljYTplbSBhYnN0cmF0bw==",
      "YzItZmlsb3NvZmljYTphIGNvbnRyYWRpY2Fv"
    ]
  },
  {
    "id": "c2-formal",
    "level": "C2",
    "unitId": "c2-language",
    "unit": "The language itself",
    "order": 3,
    "minutes": 18,
    "title": "The formal register",
    "titlePt": "O registo formal",
    "skill": "mix",
    "summary": "Formal writing at C2: the opinion piece, the official letter, the register that signals institution, not person.",
    "goals": [
      "Shift from tu to o senhor / a senhora without stiffness",
      "Use the mesóclise in formal writing naturally",
      "Recognise and produce the impersonal institutional voice"
    ],
    "image": "/scenes/office.jpg",
    "vocabIds": [
      "YzItZm9ybWFsOmV4bW8gc2VuaG9y",
      "YzItZm9ybWFsOnZpciBwb3IgbWVpbyBkYSBwcmVzZW50ZQ==",
      "YzItZm9ybWFsOmEgbWVzb2NsaXNl",
      "YzItZm9ybWFsOm8gcmVxdWVyaW1lbnRv",
      "YzItZm9ybWFsOmluZGVmZXJpcg==",
      "YzItZm9ybWFsOmRlZmVyaXI=",
      "YzItZm9ybWFsOnNlbSBtYWlzIHN1YnNjcmV2by1tZQ=="
    ]
  },
  {
    "id": "c2-fontes",
    "level": "C2",
    "unitId": "c2-craft",
    "unit": "Precision & style",
    "order": 1,
    "minutes": 20,
    "title": "Writing with sources",
    "titlePt": "A escrita com fontes",
    "skill": "mix",
    "summary": "A C2 research paragraph: attribute a claim, test the evidence, and put sources into real conversation.",
    "goals": [
      "Attribute a claim without endorsing it",
      "Distinguish what evidence shows from what an author infers",
      "Synthesize sources that qualify each other"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YzItZm9udGVzOmEgZm9udGUgcHJpbWFyaWE=",
      "YzItZm9udGVzOmEgY2l0YWNhbw==",
      "YzItZm9udGVzOnBhcmFmcmFzZWFy",
      "YzItZm9udGVzOmNvbmZyb250YXI=",
      "YzItZm9udGVzOmEgZXZpZGVuY2lh",
      "YzItZm9udGVzOmNvbnR1ZG8=",
      "YzItZm9udGVzOmVtIGNvbmZyb250byBjb20="
    ]
  },
  {
    "id": "c2-narrativa",
    "level": "C2",
    "unitId": "c2-craft",
    "unit": "Precision & style",
    "order": 2,
    "minutes": 20,
    "title": "The voice behind the voice",
    "titlePt": "A voz por detrás da voz",
    "skill": "read",
    "summary": "A C2 narrative passage: locate focalization, hear free indirect discourse, and test an interpretation against clues.",
    "goals": [
      "Distinguish the narrator's grammar from a character's perspective",
      "Track deictic words and evaluative language",
      "Qualify an interpretation instead of treating ambiguity as permission"
    ],
    "image": "/scenes/books.jpg",
    "vocabIds": [
      "YzItbmFycmF0aXZhOm8gZGlzY3Vyc28gaW5kaXJldG8gbGl2cmU=",
      "YzItbmFycmF0aXZhOmEgZm9jYWxpemFjYW8=",
      "YzItbmFycmF0aXZhOm8gcG9udG8gZGUgdmlzdGE=",
      "YzItbmFycmF0aXZhOmEgZWxpcHNl",
      "YzItbmFycmF0aXZhOnN1Z2VyaXI=",
      "YzItbmFycmF0aXZhOm8gbmFycmFkb3IgdGVzdGVtdW5oYQ==",
      "YzItbmFycmF0aXZhOmEgdm96IGRhIHBlcnNvbmFnZW0="
    ]
  },
  {
    "id": "c2-aula",
    "level": "C2",
    "unitId": "c2-craft",
    "unit": "Precision & style",
    "order": 3,
    "minutes": 20,
    "title": "The lecture without slides",
    "titlePt": "A aula magna",
    "skill": "listen",
    "summary": "A C2 academic lecture: follow the argument through digressions, evidence, and a provisional conclusion.",
    "goals": [
      "Follow signposting across a long spoken argument",
      "Separate a claim from the evidence offered for it",
      "Anticipate the next step with the future subjunctive"
    ],
    "image": "/scenes/office.jpg",
    "vocabIds": [
      "YzItYXVsYTphIGF1bGEgbWFnbmE=",
      "YzItYXVsYTphIGV4cG9zaWNhbw==",
      "YzItYXVsYTphIGRpZ3Jlc3Nhbw==",
      "YzItYXVsYTpvIGNvbnRyYS1leGVtcGxv",
      "YzItYXVsYTpvIHJhY2lvY2luaW8=",
      "YzItYXVsYTplbSBzaW50ZXNl",
      "YzItYXVsYTphc3NpbSBxdWU="
    ]
  },
  {
    "id": "c2-retorica",
    "level": "C2",
    "unitId": "c2-craft",
    "unit": "Precision & style",
    "order": 4,
    "minutes": 20,
    "title": "The rhythm of public speech",
    "titlePt": "A retórica pública",
    "skill": "mix",
    "summary": "A C2 rhetoric workshop: hear repetition, opposition, and climax, then build a parallel sentence with evidence.",
    "goals": [
      "Identify anaphora, antithesis, and climax in speech",
      "Explain what repetition adds and what it cannot prove",
      "Produce a balanced sentence without losing precision"
    ],
    "image": "/scenes/terrace.jpg",
    "vocabIds": [
      "YzItcmV0b3JpY2E6YSBhbmFmb3Jh",
      "YzItcmV0b3JpY2E6YSBhbnRpdGVzZQ==",
      "YzItcmV0b3JpY2E6YSBwZXJndW50YSByZXRvcmljYQ==",
      "YzItcmV0b3JpY2E6YSBlbnVtZXJhY2Fv",
      "YzItcmV0b3JpY2E6byBjbGltYXg=",
      "YzItcmV0b3JpY2E6ZW5mYXRpY28=",
      "YzItcmV0b3JpY2E6Y29tIGVmZWl0bw=="
    ]
  },
  {
    "id": "c2-revisao",
    "level": "C2",
    "unitId": "c2-craft",
    "unit": "Precision & style",
    "order": 5,
    "minutes": 20,
    "title": "Editing your own sentence",
    "titlePt": "A revisão do texto",
    "skill": "mix",
    "summary": "A C2 editing desk: find the grammatical subject, clear the pronoun's antecedent, and cut without changing the argument.",
    "goals": [
      "Diagnose an ambiguous pronoun or agreement error",
      "Remove redundancy while preserving logical relations",
      "Read a revision for clarity, rhythm, and register"
    ],
    "image": "/scenes/office.jpg",
    "vocabIds": [
      "YzItcmV2aXNhbzphIHJldmlzYW8=",
      "YzItcmV2aXNhbzphIHJlZGFjYW8=",
      "YzItcmV2aXNhbzpvIHBsZW9uYXNtbw==",
      "YzItcmV2aXNhbzphIGNvbmNpc2Fv",
      "YzItcmV2aXNhbzpyZWZvcm11bGFy",
      "YzItcmV2aXNhbzpzdXByaW1pcg==",
      "YzItcmV2aXNhbzpvIGFudGVjZWRlbnRl"
    ]
  }
];

export const radioBulletins: RadioBulletinMetadata[] = [
  {
    "id": "radio-tempo",
    "level": "A1",
    "minutes": 6,
    "station": "Antena 1",
    "title": "This morning's weather",
    "titlePt": "O tempo",
    "kicker": "A short bulletin. One listen. Three facts.",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "radio-mercado",
    "level": "A1",
    "minutes": 6,
    "station": "Rádio Municipal",
    "title": "Market hours",
    "titlePt": "O mercado",
    "kicker": "A public notice, the kind that lives on a loudspeaker.",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "radio-eletrico",
    "level": "A2",
    "minutes": 7,
    "station": "Carris",
    "title": "Tram delay",
    "titlePt": "Atraso",
    "kicker": "Service announcements are real Portuguese — short, polite, full of por.",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "radio-fim-de-semana",
    "level": "A2",
    "minutes": 7,
    "station": "Antena 1",
    "title": "A weekend in Belém",
    "titlePt": "Fim de semana",
    "kicker": "Plans, weather, and a closed car park — small-talk fuel.",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "radio-tempo-a2",
    "level": "A2",
    "minutes": 7,
    "station": "Antena 1",
    "title": "The week's weather",
    "titlePt": "O tempo da semana",
    "kicker": "A forecast is a radio staple: days, numbers, and what to wear (#253).",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "radio-noticias-a2",
    "level": "A2",
    "minutes": 7,
    "station": "Rádio Municipal",
    "title": "New metro hours",
    "titlePt": "Novos horários",
    "kicker": "Short news: who announced what, and what changes (#253).",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "radio-aviso-a2",
    "level": "A2",
    "minutes": 7,
    "station": "Carris",
    "title": "Water cut",
    "titlePt": "Corte de água",
    "kicker": "A service notice, the kind you hear on a loudspeaker (#253).",
    "image": "/scenes/street.jpg"
  },
  {
    "id": "radio-liberdade",
    "level": "B1",
    "minutes": 8,
    "station": "TSF",
    "title": "Works on Liberdade",
    "titlePt": "Obras",
    "kicker": "Catch the lead verb. Ignore portanto. Write one fact.",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "radio-livraria",
    "level": "B1",
    "minutes": 8,
    "station": "Antena 2",
    "title": "A book for the week",
    "titlePt": "A recomendação",
    "kicker": "Culture radio is slower. Listen for the recommendation, then the price.",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "radio-tempo-b1",
    "level": "B1",
    "minutes": 8,
    "station": "TSF",
    "title": "A front arrives",
    "titlePt": "Chega uma frente",
    "kicker": "Weather with a front — listen for the wind and the drop (#253).",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "radio-noticias-b1",
    "level": "B1",
    "minutes": 8,
    "station": "Antena 1",
    "title": "The new library",
    "titlePt": "A nova biblioteca",
    "kicker": "Short news with a condition: free for the first month (#253).",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "radio-cultura-b1",
    "level": "B1",
    "minutes": 8,
    "station": "Antena 2",
    "title": "Culture week",
    "titlePt": "Semana da cultura",
    "kicker": "A cultural notice: what, when, and how to join (#253).",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "radio-cidade",
    "level": "B2",
    "minutes": 8,
    "station": "TSF",
    "title": "Who the city is for",
    "titlePt": "A cidade",
    "kicker": "Opinion radio. Hedge, concede, then land.",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "radio-cozinha",
    "level": "B2",
    "minutes": 6,
    "station": "Antena 1",
    "title": "Radio in the kitchen",
    "titlePt": "Na cozinha",
    "kicker": "How to keep listening after the course: three words, no rewind.",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "radio-pacote",
    "level": "C1",
    "minutes": 10,
    "station": "TSF",
    "title": "The housing package",
    "titlePt": "O pacote",
    "kicker": "Natural speed. Three facts. No rewind as a habit.",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "radio-condominio-b1",
    "level": "B1",
    "minutes": 8,
    "station": "Antena 1",
    "title": "Works in the building",
    "titlePt": "Obras no prédio",
    "kicker": "Short news about a condominium — listen for the dates and the lift (#282).",
    "image": "/scenes/stairwell.jpg"
  },
  {
    "id": "radio-greve-b1",
    "level": "B1",
    "minutes": 8,
    "station": "TSF",
    "title": "A transport strike",
    "titlePt": "Greve nos transportes",
    "kicker": "Short news about a strike — listen for which lines are affected (#282).",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "radio-saude-b1",
    "level": "B1",
    "minutes": 8,
    "station": "Rádio Renascença",
    "title": "The flu campaign",
    "titlePt": "Campanha da gripe",
    "kicker": "A health notice — listen for who should get vaccinated and where (#282).",
    "image": "/scenes/centro-saude.jpg"
  },
  {
    "id": "radio-economia-b2",
    "level": "B2",
    "minutes": 9,
    "station": "Antena 1",
    "title": "Inflation eases slightly",
    "titlePt": "A inflação desce um pouco",
    "kicker": "Economy news at B2 — listen for the rate, the causes and the forecast (#282).",
    "image": "/scenes/market.jpg"
  },
  {
    "id": "radio-incendios-b2",
    "level": "B2",
    "minutes": 9,
    "station": "TSF",
    "title": "Wildfire prevention",
    "titlePt": "Prevenção de incêndios",
    "kicker": "Environment news at B2 — listen for the measures and the penalties (#282).",
    "image": "/scenes/miradouro.jpg"
  },
  {
    "id": "radio-justica-b2",
    "level": "B2",
    "minutes": 9,
    "station": "Rádio Renascença",
    "title": "Courts backlog",
    "titlePt": "Atrasos nos tribunais",
    "kicker": "Justice news at B2 — listen for the numbers and the proposed reform (#282).",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "radio-c1-politica",
    "level": "C1",
    "minutes": 10,
    "station": "TSF",
    "title": "The budget debate",
    "titlePt": "O orçamento",
    "kicker": "Natural speed. Political argument with concession and hedge.",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "radio-c1-literatura",
    "level": "C1",
    "minutes": 8,
    "station": "Antena 2",
    "title": "A new novel and the literary prize",
    "titlePt": "O prémio literário",
    "kicker": "Cultural bulletin. Literary register, measured pace.",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "radio-b2-saude",
    "level": "B2",
    "minutes": 8,
    "station": "Antena 1",
    "title": "Flu season and the health centre",
    "titlePt": "A gripe",
    "kicker": "Service bulletin. Practical information about the SNS.",
    "image": "/scenes/centro-saude.jpg"
  },
  {
    "id": "radio-filosofia-c2",
    "level": "C2",
    "minutes": 12,
    "station": "Antena 2",
    "title": "The ethics of memory",
    "titlePt": "A ética da memória",
    "kicker": "A philosophical essay read at natural speed. Follow the argument, not every word.",
    "image": "/scenes/radio.jpg"
  }
];

export const readingPieces: ReadingPieceMetadata[] = [
  {
    "id": "read-aviso",
    "level": "A1",
    "minutes": 8,
    "kind": "notice",
    "source": "A shop door in Campo de Ourique",
    "title": "A closed sign",
    "titlePt": "Aviso",
    "image": "/scenes/cafe.jpg"
  },
  {
    "id": "read-postal",
    "level": "A1",
    "minutes": 8,
    "kind": "message",
    "source": "A postcard from a friend in Porto",
    "title": "A few lines from Porto",
    "titlePt": "Postal",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "read-postal-a2",
    "level": "A2",
    "minutes": 8,
    "kind": "message",
    "source": "A postcard from a friend after a weekend in Évora",
    "title": "A weekend in Évora",
    "titlePt": "Postal de Évora",
    "image": "/scenes/miradouro.jpg"
  },
  {
    "id": "read-mensagem",
    "level": "A2",
    "minutes": 8,
    "kind": "message",
    "source": "A text from Inês",
    "title": "Tomorrow night",
    "titlePt": "Mensagem",
    "image": "/scenes/cafe.jpg"
  },
  {
    "id": "read-talho",
    "level": "A2",
    "minutes": 9,
    "kind": "notice",
    "source": "A note on the butcher's counter",
    "title": "What they have today",
    "titlePt": "O talho",
    "image": "/scenes/cafe.jpg"
  },
  {
    "id": "read-noticia",
    "level": "B1",
    "minutes": 12,
    "kind": "news",
    "source": "A short regional column",
    "title": "Rain and the bridge",
    "titlePt": "A ponte",
    "image": "/scenes/radio.jpg"
  },
  {
    "id": "read-cronica",
    "level": "B1",
    "minutes": 12,
    "kind": "page",
    "source": "A newspaper crónica (original)",
    "title": "The hour of the bica",
    "titlePt": "A hora da bica",
    "image": "/scenes/cafe.jpg"
  },
  {
    "id": "read-pessoa",
    "level": "B2",
    "minutes": 12,
    "kind": "page",
    "source": "A page in the style of a Lisbon notebook (original)",
    "title": "Several men, one river",
    "titlePt": "O rio",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "read-desacordo",
    "level": "B2",
    "minutes": 10,
    "kind": "page",
    "source": "A column, after dinner",
    "title": "Leaving the door open",
    "titlePt": "A porta",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "read-cronica-electrico",
    "level": "C1",
    "minutes": 15,
    "kind": "column",
    "source": "A Sunday crónica in a Lisbon paper",
    "title": "The tram that persists",
    "titlePt": "O eléctrico teima",
    "image": "/scenes/tram.jpg"
  },
  {
    "id": "read-aviso-obras",
    "level": "A1",
    "minutes": 8,
    "kind": "notice",
    "source": "A sign on a street in Lisbon",
    "title": "Roadworks ahead",
    "titlePt": "Obras na rua",
    "image": "/scenes/street.jpg"
  },
  {
    "id": "read-aviso-horario",
    "level": "A2",
    "minutes": 8,
    "kind": "notice",
    "source": "A notice on the bakery door",
    "title": "New opening hours",
    "titlePt": "Novo horário",
    "image": "/scenes/padaria.jpg"
  },
  {
    "id": "read-aviso-evento",
    "level": "A2",
    "minutes": 8,
    "kind": "notice",
    "source": "A poster on a terrace in Alfama",
    "title": "Street party on Saturday",
    "titlePt": "Festa na rua",
    "image": "/scenes/terrace.jpg"
  },
  {
    "id": "read-tarefa-mensagem",
    "level": "A2",
    "minutes": 12,
    "kind": "task",
    "source": "Practice task — not an official CIPLE exam",
    "title": "Uma mensagem ao senhorio",
    "titlePt": "Escrever uma mensagem",
    "image": "/scenes/phone.jpg"
  },
  {
    "id": "read-bula",
    "level": "B1",
    "minutes": 8,
    "kind": "page",
    "source": "The leaflet (a bula) inside a box of medicine",
    "title": "The leaflet in the box",
    "titlePt": "A bula na caixa",
    "image": "/scenes/farmacia.jpg"
  },
  {
    "id": "read-tarefa-postal",
    "level": "A2",
    "minutes": 10,
    "kind": "task",
    "source": "Practice task — not an official CIPLE exam",
    "title": "Um postal para um amigo",
    "titlePt": "Escrever um postal",
    "image": "/scenes/phone.jpg"
  },
  {
    "id": "read-aviso-reuniao-b1",
    "level": "B1",
    "minutes": 9,
    "kind": "notice",
    "source": "A notice in the building lobby",
    "title": "Residents' meeting",
    "titlePt": "Reunião de moradores",
    "image": "/scenes/stairwell.jpg"
  },
  {
    "id": "read-mensagem-senhorio-b1",
    "level": "B1",
    "minutes": 9,
    "kind": "message",
    "source": "A message from your landlord",
    "title": "About the rent",
    "titlePt": "Mensagem do senhorio",
    "image": "/scenes/phone.jpg"
  },
  {
    "id": "read-tarefa-b1-carta-amigo",
    "level": "B1",
    "minutes": 15,
    "kind": "task",
    "source": "Practice task — not an official DEPLE exam",
    "title": "A letter to a friend",
    "titlePt": "Carta a um amigo",
    "image": "/scenes/friends.jpg"
  },
  {
    "id": "read-tarefa-b1-email-formal",
    "level": "B1",
    "minutes": 15,
    "kind": "task",
    "source": "Practice task — not an official DEPLE exam",
    "title": "A formal email",
    "titlePt": "Um e-mail formal",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "read-tarefa-b1-postal",
    "level": "B1",
    "minutes": 15,
    "kind": "task",
    "source": "Practice task — not an official DEPLE exam",
    "title": "A postcard to a friend",
    "titlePt": "Um postal para um amigo",
    "image": "/scenes/friends.jpg"
  },
  {
    "id": "read-aviso-condominio-c1",
    "level": "C1",
    "minutes": 10,
    "kind": "notice",
    "source": "A notice in the building lobby",
    "title": "Extraordinary condominium assembly",
    "titlePt": "Assembleia de condomínio extraordinária",
    "image": "/scenes/stairwell.jpg"
  },
  {
    "id": "read-mensagem-camara-c1",
    "level": "C1",
    "minutes": 10,
    "kind": "message",
    "source": "A letter from the city council",
    "title": "About the housing application",
    "titlePt": "Mensagem da câmara municipal",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "read-cronica-mercado-c1",
    "level": "C1",
    "minutes": 15,
    "kind": "column",
    "source": "A Sunday crónica in a Lisbon paper",
    "title": "The market that remembers",
    "titlePt": "O mercado que se lembra",
    "image": "/scenes/market.jpg"
  },
  {
    "id": "read-tarefa-c1-opiniao",
    "level": "C1",
    "minutes": 20,
    "kind": "task",
    "source": "Practice task — not an official DEPLE exam",
    "title": "An opinion text",
    "titlePt": "Um texto de opinião",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "read-tarefa-c1-reclamacao",
    "level": "C1",
    "minutes": 20,
    "kind": "task",
    "source": "Practice task — not an official DEPLE exam",
    "title": "A formal complaint",
    "titlePt": "Uma reclamação formal",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "read-c1-ensaio",
    "level": "C1",
    "minutes": 15,
    "kind": "column",
    "source": "An opinion essay in a Lisbon daily",
    "title": "The tyranny of the urgent",
    "titlePt": "O urgente e o importante",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "read-c1-opiniao",
    "level": "C1",
    "minutes": 12,
    "kind": "column",
    "source": "A Sunday opinion piece",
    "title": "In defence of doubt",
    "titlePt": "Em defesa da dúvida",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "read-b2-contrato",
    "level": "B2",
    "minutes": 10,
    "kind": "page",
    "source": "A residential lease contract (simplified extract)",
    "title": "Reading your rental contract",
    "titlePt": "O contrato de arrendamento",
    "image": "/scenes/doorway.jpg"
  },
  {
    "id": "read-b2-sns",
    "level": "B2",
    "minutes": 10,
    "kind": "notice",
    "source": "A notice from the centro de saúde",
    "title": "How the health centre works",
    "titlePt": "O centro de saúde",
    "image": "/scenes/centro-saude.jpg"
  },
  {
    "id": "read-b2-digital",
    "level": "B2",
    "minutes": 10,
    "kind": "news",
    "source": "A technology news brief",
    "title": "Portugal and the digital state",
    "titlePt": "O Estado digital",
    "image": "/scenes/texting.jpg"
  },
  {
    "id": "read-ensaio-c2",
    "level": "C2",
    "minutes": 18,
    "kind": "column",
    "source": "A literary essay in a Saturday magazine",
    "title": "The tyranny of the clear sentence",
    "titlePt": "A tirania da frase clara",
    "image": "/scenes/books.jpg"
  }
];

export const grammarDrills: GrammarDrillMetadata[] = [
  {
    "id": "gram-a1-ser-estar",
    "level": "A1",
    "minutes": 8,
    "title": "Ser vs estar",
    "titlePt": "Ser e estar",
    "focus": "Who you are, and how you are today",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWExLXNlci1lc3Rhcjpzb3UgZGUgZnJhbmtmdXJ0",
      "Z3JhbW1hcjpncmFtLWExLXNlci1lc3Rhcjplc3RvdSBjYW5zYWRv",
      "Z3JhbW1hcjpncmFtLWExLXNlci1lc3RhcjpzYW8gdHJlcyBob3Jhcw=="
    ]
  },
  {
    "id": "gram-a1-presente-regular",
    "level": "A1",
    "minutes": 8,
    "title": "Falo, como, abro — the regular present",
    "titlePt": "Presente regular",
    "focus": "The regular endings of -ar, -er and -ir verbs",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWExLXByZXNlbnRlLXJlZ3VsYXI6ZmFsbw==",
      "Z3JhbW1hcjpncmFtLWExLXByZXNlbnRlLXJlZ3VsYXI6Y29tZW1vcw==",
      "Z3JhbW1hcjpncmFtLWExLXByZXNlbnRlLXJlZ3VsYXI6YWJyZW0="
    ]
  },
  {
    "id": "gram-a1-acordo",
    "level": "A1",
    "minutes": 8,
    "title": "Agreement — gender, you, thank you",
    "titlePt": "Concordância",
    "focus": "The word agrees with the speaker or the thing",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWExLWFjb3JkbzpvYnJpZ2FkYQ==",
      "Z3JhbW1hcjpncmFtLWExLWFjb3JkbzphIG1pbmhhIG1hZQ==",
      "Z3JhbW1hcjpncmFtLWExLWFjb3JkbzpvIG1ldSBjYWZl"
    ]
  },
  {
    "id": "gram-a1-ha",
    "level": "A1",
    "minutes": 8,
    "title": "Há, tem, está — existing, having, being",
    "titlePt": "Há",
    "focus": "There is, I have, it is (over there)",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWExLWhhOm5hbyBoYSBwYW8=",
      "Z3JhbW1hcjpncmFtLWExLWhhOnRlbSBwYW8=",
      "Z3JhbW1hcjpncmFtLWExLWhhOm8gd2MgZXN0YSBhbyBmdW5kbw=="
    ]
  },
  {
    "id": "gram-a1-enclise",
    "level": "A1",
    "minutes": 8,
    "title": "Chamo-me — the pronoun rides the verb",
    "titlePt": "Énclise",
    "focus": "Pronouns after the verb; reflexive verbs",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWExLWVuY2xpc2U6Y2hhbW8tbWUgYW5kcmVhcw==",
      "Z3JhbW1hcjpncmFtLWExLWVuY2xpc2U6ZG9pLW1lIGEgY2FiZWNh",
      "Z3JhbW1hcjpncmFtLWExLWVuY2xpc2U6bGV2YW50by1tZSBhcyBzZXRl"
    ]
  },
  {
    "id": "gram-a1-demonstrativos",
    "level": "A1",
    "minutes": 8,
    "title": "Este, esse, aquele — this, that, that over there",
    "titlePt": "Demonstrativos — este, esse, aquele",
    "focus": "Three-way distance, the neutral forms, and the em/de contractions",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWExLWRlbW9uc3RyYXRpdm9zOmVzdGUgY2FmZQ==",
      "Z3JhbW1hcjpncmFtLWExLWRlbW9uc3RyYXRpdm9zOmVzc2UgYWk=",
      "Z3JhbW1hcjpncmFtLWExLWRlbW9uc3RyYXRpdm9zOm5lc3Nl"
    ]
  },
  {
    "id": "gram-a2-continuo",
    "level": "A2",
    "minutes": 8,
    "title": "The European continuous",
    "titlePt": "Está a…",
    "focus": "Estar a + infinitive, not the Brazilian -ndo",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWEyLWNvbnRpbnVvOmVzdG91IGEgYXByZW5kZXI=",
      "Z3JhbW1hcjpncmFtLWEyLWNvbnRpbnVvOmVzdGEgYSBjaG92ZXI=",
      "Z3JhbW1hcjpncmFtLWEyLWNvbnRpbnVvOmVzdGFtb3MgYSBqYW50YXI="
    ]
  },
  {
    "id": "gram-a2-passado",
    "level": "A2",
    "minutes": 10,
    "title": "Yesterday — the pretérito",
    "titlePt": "Pretérito",
    "focus": "Finished events, plus gostar de",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWEyLXBhc3NhZG86ZnVp",
      "Z3JhbW1hcjpncmFtLWEyLXBhc3NhZG86Z29zdGVp",
      "Z3JhbW1hcjpncmFtLWEyLXBhc3NhZG86YW1hbmhhIHZvdSB0ZWxlZm9uYXI="
    ]
  },
  {
    "id": "gram-a2-preps",
    "level": "A2",
    "minutes": 8,
    "title": "A, em, de, para — the four roads",
    "titlePt": "Preposições",
    "focus": "Go to, live in, come from, this is for",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWEyLXByZXBzOnZvdSBhbyBwb3J0bw==",
      "Z3JhbW1hcjpncmFtLWEyLXByZXBzOm1vcm8gZW0gbGlzYm9h",
      "Z3JhbW1hcjpncmFtLWEyLXByZXBzOnNvdSBkZSBmcmFua2Z1cnQ="
    ]
  },
  {
    "id": "gram-a2-imperativo",
    "level": "A2",
    "minutes": 8,
    "title": "Diga, olhe, vire — the imperativo",
    "titlePt": "O imperativo",
    "focus": "Commands: tu, você, o senhor — and the negative",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWEyLWltcGVyYXRpdm86ZGEtbWUgaXNzbw==",
      "Z3JhbW1hcjpncmFtLWEyLWltcGVyYXRpdm86bmFvIGxoZSBkZXM=",
      "Z3JhbW1hcjpncmFtLWEyLWltcGVyYXRpdm86b2xoYSBwYXJhIGEgZnJlbnRlIGUgdmlyYSBhIGVzcXVlcmRh"
    ]
  },
  {
    "id": "gram-a2-comparativos",
    "level": "A2",
    "minutes": 8,
    "title": "Mais caro do que — comparatives and superlatives",
    "titlePt": "Comparativos e superlativos",
    "focus": "More than, less than, the most — at the market",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWEyLWNvbXBhcmF0aXZvczptYWlzIGNhcm8gZG8gcXVl",
      "Z3JhbW1hcjpncmFtLWEyLWNvbXBhcmF0aXZvczpvIG1lbGhvcg==",
      "Z3JhbW1hcjpncmFtLWEyLWNvbXBhcmF0aXZvczp0YW8gY2FybyBxdWFudG8="
    ]
  },
  {
    "id": "gram-a2-pronomes",
    "level": "A2",
    "minutes": 8,
    "title": "Compro-o, vou comprá-lo — object pronouns o/a/lhe",
    "titlePt": "Pronomes complemento — o, a, os, as, lhe",
    "focus": "The pronoun rides the verb — énclise",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWEyLXByb25vbWVzOmNvbXByby1v",
      "Z3JhbW1hcjpncmFtLWEyLXByb25vbWVzOmNvbXByYS1sbw==",
      "Z3JhbW1hcjpncmFtLWEyLXByb25vbWVzOmNvbXByYW0tbmE="
    ]
  },
  {
    "id": "gram-a2-mais-que-perfeito",
    "level": "A2",
    "minutes": 8,
    "title": "Já tinha saído — the pluperfect",
    "titlePt": "O mais-que-perfeito",
    "focus": "What had already happened — ter (imperfeito) + particípio",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWEyLW1haXMtcXVlLXBlcmZlaXRvOm8gY29tYm9pbyBqYSB0aW5oYSBzYWlkbw==",
      "Z3JhbW1hcjpncmFtLWEyLW1haXMtcXVlLXBlcmZlaXRvOmZlaXRv",
      "Z3JhbW1hcjpncmFtLWEyLW1haXMtcXVlLXBlcmZlaXRvOmphIHRpbmhhbSBjb21pZG8="
    ]
  },
  {
    "id": "gram-a2-indefinidos",
    "level": "A2",
    "minutes": 8,
    "title": "Não vi ninguém — indefinidos and the double negative",
    "titlePt": "Indefinidos — alguém, ninguém, tudo, nada",
    "focus": "Someone, no one, everything, nothing — and the double não",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWEyLWluZGVmaW5pZG9zOm5hbyB2aSBuaW5ndWVt",
      "Z3JhbW1hcjpncmFtLWEyLWluZGVmaW5pZG9zOm5hbyBoYSBuYWRhIGFxdWk=",
      "Z3JhbW1hcjpncmFtLWEyLWluZGVmaW5pZG9zOm5hbyB2aSBuZW5odW1hIHBlc3NvYQ=="
    ]
  },
  {
    "id": "gram-b1-dois-passados",
    "level": "B1",
    "minutes": 10,
    "title": "Two pasts — scene and cut",
    "titlePt": "Dois passados",
    "focus": "Imperfeito paints; pretérito cuts",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIxLWRvaXMtcGFzc2Fkb3M6Y2hvdmlhIHF1YW5kbyBvIGVsZWN0cmljbyBwYXJvdQ==",
      "Z3JhbW1hcjpncmFtLWIxLWRvaXMtcGFzc2Fkb3M6Y29zdHVtYXZhIGlyIGEgcGU=",
      "Z3JhbW1hcjpncmFtLWIxLWRvaXMtcGFzc2Fkb3M6ZXJhIHRhcmRlIGUgaGF2aWEgcG91Y2EgZ2VudGU="
    ]
  },
  {
    "id": "gram-b1-subjuntivo",
    "level": "B1",
    "minutes": 10,
    "title": "The first conjuntivo",
    "titlePt": "O conjuntivo",
    "focus": "Wish, doubt, emotion, and a different subject after que",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIxLXN1Ymp1bnRpdm86ZmFsZQ==",
      "Z3JhbW1hcjpncmFtLWIxLXN1Ymp1bnRpdm86c2VqYQ==",
      "Z3JhbW1hcjpncmFtLWIxLXN1Ymp1bnRpdm86cXVlcm8gcXVlIHZlbmhhcw=="
    ]
  },
  {
    "id": "gram-b1-infinitivo",
    "level": "B1",
    "minutes": 10,
    "title": "The personal infinitive",
    "titlePt": "Infinitivo pessoal",
    "focus": "Para eu ir, para tu ires — Europe's favourite trick",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIxLWluZmluaXRpdm86cGFyYSBldSBpcg==",
      "Z3JhbW1hcjpncmFtLWIxLWluZmluaXRpdm86cGFyYSBub3MgZmFsYXJtb3M=",
      "Z3JhbW1hcjpncmFtLWIxLWluZmluaXRpdm86YW50ZXMgZGUgc2FpcmVz"
    ]
  },
  {
    "id": "gram-b1-perfeito-composto",
    "level": "B1",
    "minutes": 10,
    "title": "Tenho andado — the perfect compound past",
    "titlePt": "Pretérito perfeito composto",
    "focus": "A past action that is still with you",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIxLXBlcmZlaXRvLWNvbXBvc3RvOnRlbmhvIGFuZGFkbyBtdWl0byB1bHRpbWFtZW50ZQ==",
      "Z3JhbW1hcjpncmFtLWIxLXBlcmZlaXRvLWNvbXBvc3RvOnBvc3Rv",
      "Z3JhbW1hcjpncmFtLWIxLXBlcmZlaXRvLWNvbXBvc3RvOmVsYSB0ZW0gdmlzdG8gZmlsbWVz"
    ]
  },
  {
    "id": "gram-b1-passiva",
    "level": "B1",
    "minutes": 10,
    "title": "Foi aprovado — the passive voice",
    "titlePt": "A voz passiva",
    "focus": "ser + past participle, with agreement; the agent with por",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIxLXBhc3NpdmE6YSBjYXJ0YSBmb2kgZXNjcml0YQ==",
      "Z3JhbW1hcjpncmFtLWIxLXBhc3NpdmE6YXMgY2FydGFzIGZvcmFtIGVzY3JpdGFz",
      "Z3JhbW1hcjpncmFtLWIxLXBhc3NpdmE6byBwcm9qZXRvIGZvaSBhcHJvdmFkbyBwZWxvIHBhcmxhbWVudG8="
    ]
  },
  {
    "id": "gram-b1-discurso",
    "level": "B1",
    "minutes": 10,
    "title": "Disse que…, perguntou se… — reported speech",
    "titlePt": "O discurso indireto",
    "focus": "Tense and person shifts after disse que, perguntou se, pediu que",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIxLWRpc2N1cnNvOmVsZSBkaXNzZSBxdWUgZXN0YXZhIGNhbnNhZG8=",
      "Z3JhbW1hcjpncmFtLWIxLWRpc2N1cnNvOmNob3Zlcmlh",
      "Z3JhbW1hcjpncmFtLWIxLWRpc2N1cnNvOmVsYSBwZXJndW50b3Ugc2UgZXUgcXVlcmlhIHVtIGNhZmU="
    ]
  },
  {
    "id": "gram-b1-conjuntivo-conjuncoes",
    "level": "B1",
    "minutes": 10,
    "title": "Para que, embora, antes que — the conjuntivo beyond wishes",
    "titlePt": "O conjuntivo depois de conjunções",
    "focus": "para que, embora, antes que, caso — and relatives with an indefinite antecedent",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIxLWNvbmp1bnRpdm8tY29uanVuY29lczplbWJvcmEgZXN0ZWphIGEgY2hvdmVy",
      "Z3JhbW1hcjpncmFtLWIxLWNvbmp1bnRpdm8tY29uanVuY29lczpwYXJhIHF1ZSBwYXNzZXM=",
      "Z3JhbW1hcjpncmFtLWIxLWNvbmp1bnRpdm8tY29uanVuY29lczphbnRlcyBxdWUgY2hvdmE="
    ]
  },
  {
    "id": "gram-b1-diminutivos",
    "level": "B1",
    "minutes": 10,
    "title": "Bocadinho, beijinhos, lindíssimo — the friendly suffixes",
    "titlePt": "Diminutivos e superlativos — -inho/-zinho, -ito, -íssimo",
    "focus": "Small and fond with -inho/-zinho/-ito, very with -íssimo or muito",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIxLWRpbWludXRpdm9zOnVtIGNhZmV6aW5obw==",
      "Z3JhbW1hcjpncmFtLWIxLWRpbWludXRpdm9zOnVtYSBjYXNpbmhh",
      "Z3JhbW1hcjpncmFtLWIxLWRpbWludXRpdm9zOmxpbmRpc3NpbW8="
    ]
  },
  {
    "id": "gram-b2-cliticos",
    "level": "B2",
    "minutes": 10,
    "title": "Clitics that make you sound local",
    "titlePt": "Clíticos",
    "focus": "Custa-me, faz-me, falar consigo",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIyLWNsaXRpY29zOmN1c3RhLW1lIGFjb3JkYXIgY2Vkbw==",
      "Z3JhbW1hcjpncmFtLWIyLWNsaXRpY29zOmxlbWJyby1tZSBkZSB0aQ==",
      "Z3JhbW1hcjpncmFtLWIyLWNsaXRpY29zOnBvc3NvIGZhbGFyIGNvbnNpZ28="
    ]
  },
  {
    "id": "gram-b2-hedges",
    "level": "B2",
    "minutes": 10,
    "title": "Disagree without leaving the room",
    "titlePt": "Matizes",
    "focus": "Há quem + subjunctive, hedges, concession",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIyLWhlZGdlczpoYSBxdWVtIGRpZ2EgcXVl",
      "Z3JhbW1hcjpncmFtLWIyLWhlZGdlczpkaXJpYSBxdWU=",
      "Z3JhbW1hcjpncmFtLWIyLWhlZGdlczpwZXJjZWJvIG1hcw=="
    ]
  },
  {
    "id": "gram-b2-relativos",
    "level": "B2",
    "minutes": 10,
    "title": "Relatives — que, o que, quem, cujo",
    "titlePt": "Relativos",
    "focus": "The clause that lets you stay in one sentence",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIyLXJlbGF0aXZvczpvIGVsZWN0cmljbyBxdWUgYXBhbmhlaQ==",
      "Z3JhbW1hcjpncmFtLWIyLXJlbGF0aXZvczphIHBlc3NvYSBjb20gcXVlbSBmYWxlaQ==",
      "Z3JhbW1hcjpncmFtLWIyLXJlbGF0aXZvczpvIHF1ZSBtZSBpcnJpdGE="
    ]
  },
  {
    "id": "gram-b2-se-tivesse",
    "level": "B2",
    "minutes": 10,
    "title": "If I had — se eu tivesse",
    "titlePt": "Se eu tivesse — imperfeito do conjuntivo + condicional",
    "focus": "Hypotheses in the present and future, and quem me dera",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIyLXNlLXRpdmVzc2U6c2UgZXUgdGl2ZXNzZSB0ZW1wbw==",
      "Z3JhbW1hcjpncmFtLWIyLXNlLXRpdmVzc2U6c2UgZXUgcHVkZXNzZQ==",
      "Z3JhbW1hcjpncmFtLWIyLXNlLXRpdmVzc2U6cXVlbSBtZSBkZXJh"
    ]
  },
  {
    "id": "gram-b2-mesoclase",
    "level": "B2",
    "minutes": 10,
    "title": "Dir-lhe-ei, dou-lho — the pronoun in the middle",
    "titlePt": "Mesóclise — dir-lhe-ei, dou-lho",
    "focus": "Pronoun placement in the future and conditional; the pairs lho/lha/mo/to",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIyLW1lc29jbGFzZTpkaXItbGhlLWVp",
      "Z3JhbW1hcjpncmFtLWIyLW1lc29jbGFzZTpkYXItbGhvLWlh",
      "Z3JhbW1hcjpncmFtLWIyLW1lc29jbGFzZTpmYXItdG8tZWk="
    ]
  },
  {
    "id": "gram-b2-gerundio",
    "level": "B2",
    "minutes": 10,
    "title": "Chegando a casa — the gerúndio",
    "titlePt": "O gerúndio — chegando a casa, vou chegando",
    "focus": "The adverbial gerúndio and ir + gerúndio, against estar a",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIyLWdlcnVuZGlvOmNoZWdhbmRvIGEgY2FzYQ==",
      "Z3JhbW1hcjpncmFtLWIyLWdlcnVuZGlvOnZvdSBjaGVnYW5kbw==",
      "Z3JhbW1hcjpncmFtLWIyLWdlcnVuZGlvOmVzdG91IGEgbGVyIG8gam9ybmFs"
    ]
  },
  {
    "id": "gram-b2-condicional-composto",
    "level": "B2",
    "minutes": 10,
    "title": "If I had known — se tivesse sabido, teria vindo",
    "titlePt": "Se tivesse sabido, teria vindo — condicional composto",
    "focus": "Past counterfactuals: mais-que-perfeito do conjuntivo + condicional composto",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIyLWNvbmRpY2lvbmFsLWNvbXBvc3RvOnNlIGV1IHRpdmVzc2Ugc2FiaWRvIHRlcmlhIHZpbmRv",
      "Z3JhbW1hcjpncmFtLWIyLWNvbmRpY2lvbmFsLWNvbXBvc3RvOnRlcmlhIGdvc3RhZG8=",
      "Z3JhbW1hcjpncmFtLWIyLWNvbmRpY2lvbmFsLWNvbXBvc3RvOnNlIGVsYSB0aXZlc3NlIHBlcmd1bnRhZG8="
    ]
  },
  {
    "id": "gram-c1-ainda-que",
    "level": "C1",
    "minutes": 10,
    "title": "Ainda que — concede, then stay",
    "titlePt": "Ainda que",
    "focus": "Concession in the subjunctive, claim in the next clause",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMxLWFpbmRhLXF1ZTphaW5kYSBxdWUgc2VqYSB0YXJkZSBmaWNv",
      "Z3JhbW1hcjpncmFtLWMxLWFpbmRhLXF1ZTptZXNtbyBxdWUgbyBwYWNvdGUgY2hlZ3Vl",
      "Z3JhbW1hcjpncmFtLWMxLWFpbmRhLXF1ZTpwb3IgbWFpcyBxdWUgZXhwbGlxdWU="
    ]
  },
  {
    "id": "gram-c1-futuro",
    "level": "C1",
    "minutes": 10,
    "title": "When it happens — futuro do conjuntivo",
    "titlePt": "Quando chegar",
    "focus": "Quando, se, assim que + the future subjunctive",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMxLWZ1dHVybzpxdWFuZG8gY2hlZ2FyIG8gY29tYm9pbw==",
      "Z3JhbW1hcjpncmFtLWMxLWZ1dHVybzpzZSBxdWlzZXJlcw==",
      "Z3JhbW1hcjpncmFtLWMxLWZ1dHVybzphc3NpbSBxdWUgc291YmVybW9z"
    ]
  },
  {
    "id": "gram-c1-registo",
    "level": "C1",
    "minutes": 8,
    "title": "Register — the room you are in",
    "titlePt": "Registo",
    "focus": "Pois, pronto, a gente, houver, the news future",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMxLXJlZ2lzdG86ZmljYW1vcyBwb3IgYXF1aQ==",
      "Z3JhbW1hcjpncmFtLWMxLXJlZ2lzdG86YSBnZW50ZSB2ZSBpc3NvIGFtYW5oYQ==",
      "Z3JhbW1hcjpncmFtLWMxLXJlZ2lzdG86aGEgcXVlbSBkaWdhIHF1ZQ=="
    ]
  },
  {
    "id": "gram-c1-tempos-compostos",
    "level": "C1",
    "minutes": 10,
    "title": "Que tenha feito, terá saído — the compound tenses",
    "titlePt": "Perfeito composto do conjuntivo e futuro composto",
    "focus": "que eu tenha feito, terá saído — and the futuro composto for conjecture",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMxLXRlbXBvcy1jb21wb3N0b3M6ZSBwZW5hIHF1ZSBuYW8gdGVuaGFzIHZpc3Rv",
      "Z3JhbW1hcjpncmFtLWMxLXRlbXBvcy1jb21wb3N0b3M6amEgdGVyYW8gY2hlZ2Fkbw==",
      "Z3JhbW1hcjpncmFtLWMxLXRlbXBvcy1jb21wb3N0b3M6dGVyYSBlc3F1ZWNpZG8="
    ]
  },
  {
    "id": "gram-c1-mesoclise-formal",
    "level": "C1",
    "minutes": 10,
    "title": "Mesóclise in formal writing — dar-se-á, dir-lhe-emos",
    "titlePt": "A mesóclise formal",
    "focus": "Pronoun placement inside future and conditional verbs in formal registers",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMxLW1lc29jbGlzZS1mb3JtYWw6ZGFyLXNlLWE=",
      "Z3JhbW1hcjpncmFtLWMxLW1lc29jbGlzZS1mb3JtYWw6ZGlyLWxoZS1lbW9z",
      "Z3JhbW1hcjpncmFtLWMxLW1lc29jbGlzZS1mb3JtYWw6ZmEtbG8tYW8="
    ]
  },
  {
    "id": "gram-c1-conjuntivas",
    "level": "C1",
    "minutes": 10,
    "title": "Nem que, salvo se, a menos que — advanced conjunctive phrases",
    "titlePt": "As locuções conjuntivas",
    "focus": "Concessive and conditional phrases that take the subjunctive",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMxLWNvbmp1bnRpdmFzOm5lbSBxdWUgY2hvdmE=",
      "Z3JhbW1hcjpncmFtLWMxLWNvbmp1bnRpdmFzOnNhbHZvIHNlIGhvdXZlciB1bSBwcm9ibGVtYQ==",
      "Z3JhbW1hcjpncmFtLWMxLWNvbmp1bnRpdmFzOmRlc2RlIHF1ZSBvIGRldm9sdmFz"
    ]
  },
  {
    "id": "gram-b2-infinitivo-pessoal",
    "level": "B2",
    "minutes": 10,
    "title": "The personal infinitive — para eu fazer, antes de eles saírem",
    "titlePt": "O infinitivo pessoal",
    "focus": "Infinitive with its own subject: para eu, antes de eles, depois de nós",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWIyLWluZmluaXRpdm8tcGVzc29hbDpwYXJhIGV1IGNoZWdhciBjZWRv",
      "Z3JhbW1hcjpncmFtLWIyLWluZmluaXRpdm8tcGVzc29hbDphbnRlcyBkZSBlbGVzIHNhaXJlbQ==",
      "Z3JhbW1hcjpncmFtLWIyLWluZmluaXRpdm8tcGVzc29hbDpkZXBvaXMgZGUgbm9zIGFzc2luYXJtb3M="
    ]
  },
  {
    "id": "gram-c2-mesoclise",
    "level": "C2",
    "minutes": 12,
    "title": "Mesóclise — the clitic inside the verb",
    "titlePt": "A mesóclise",
    "focus": "Dar-se-á, far-se-á, far-se-ia, dir-se-ia — formal writing, not speech",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMyLW1lc29jbGlzZTpmYXItc2UtYQ==",
      "Z3JhbW1hcjpncmFtLWMyLW1lc29jbGlzZTpkaXItc2UtaWE=",
      "Z3JhbW1hcjpncmFtLWMyLW1lc29jbGlzZTppbmZvcm1hci1zZS1hIG8gaW50ZXJlc3NhZG8="
    ]
  },
  {
    "id": "gram-c2-conjuntivo-avancado",
    "level": "C2",
    "minutes": 12,
    "title": "Advanced conjunctive phrases",
    "titlePt": "Conjunções avançadas",
    "focus": "Desde que, contanto que, a menos que, por mais que — nuance and register",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMyLWNvbmp1bnRpdm8tYXZhbmNhZG86Y29udGFudG8gcXVl",
      "Z3JhbW1hcjpncmFtLWMyLWNvbmp1bnRpdm8tYXZhbmNhZG86YSBtZW5vcyBxdWU=",
      "Z3JhbW1hcjpncmFtLWMyLWNvbmp1bnRpdm8tYXZhbmNhZG86c2VtIHF1ZQ=="
    ]
  },
  {
    "id": "gram-c2-infinitivo-pessoal",
    "level": "C2",
    "minutes": 10,
    "title": "The personal infinitive in complex constructions",
    "titlePt": "O infinitivo pessoal",
    "focus": "É importante nós sabermos, para eles poderem — when the infinitive inflects",
    "srsIds": [
      "Z3JhbW1hcjpncmFtLWMyLWluZmluaXRpdm8tcGVzc29hbDplIGltcG9ydGFudGUgbm9zIHNhYmVybW9z",
      "Z3JhbW1hcjpncmFtLWMyLWluZmluaXRpdm8tcGVzc29hbDpwYXJhIGVsZXMgcG9kZXJlbQ==",
      "Z3JhbW1hcjpncmFtLWMyLWluZmluaXRpdm8tcGVzc29hbDphbyBub3MgY2hlZ2FybW9z"
    ]
  }
];

export const verbDesks: VerbDeskMetadata[] = [
  {
    "id": "verb-a1-presente",
    "level": "A1",
    "minutes": 12,
    "title": "The counter verbs — present",
    "titlePt": "Presente",
    "focus": "Ser, estar, ter, ir, querer — right now"
  },
  {
    "id": "verb-a2-preterito",
    "level": "A2",
    "minutes": 16,
    "title": "Pasts and the polite would",
    "titlePt": "Passados e cortesia",
    "focus": "Pretérito, imperfeito, and the conditional of courtesy: queria, podia"
  },
  {
    "id": "verb-b1-passados",
    "level": "B1",
    "minutes": 14,
    "title": "Two pasts, and going to",
    "titlePt": "Dois passados",
    "focus": "Pretérito vs imperfeito, plus vou + infinitive"
  },
  {
    "id": "verb-b2-futuro",
    "level": "B2",
    "minutes": 14,
    "title": "Will, would, if I could",
    "titlePt": "Futuro e condicional",
    "focus": "Written future, conditional, se + imperfect subjunctive"
  },
  {
    "id": "verb-c1-conjuntivo",
    "level": "C1",
    "minutes": 14,
    "title": "When it happens, if I can, I would have",
    "titlePt": "Quando for",
    "focus": "Futuro do conjuntivo, and teria + participle"
  },
  {
    "id": "verb-c2-infinitivo",
    "level": "C2",
    "minutes": 14,
    "title": "The personal infinitive and the compound future subjunctive",
    "titlePt": "Infinitivo pessoal e futuro composto do conjuntivo",
    "focus": "Sabermos, poderem, quando tivermos feito — the inflected infinitive and its compound"
  }
];

export const speakScenarios: SpeakScenarioMetadata[] = [
  {
    "id": "pastelaria",
    "level": "A1",
    "minutes": 8,
    "title": "At the pastelaria",
    "titlePt": "Na pastelaria",
    "topic": "food",
    "image": "/scenes/pastelaria.jpg"
  },
  {
    "id": "direcoes",
    "level": "A1",
    "minutes": 8,
    "title": "Lost near the castle",
    "titlePt": "Perto do Castelo",
    "topic": "travel",
    "image": "/scenes/street.jpg"
  },
  {
    "id": "bilhete",
    "level": "A1",
    "minutes": 8,
    "title": "The ticket desk",
    "titlePt": "O bilhete",
    "topic": "travel",
    "image": "/scenes/ticket.jpg"
  },
  {
    "id": "origem",
    "level": "A1",
    "minutes": 8,
    "title": "Where you're from",
    "titlePt": "De onde é?",
    "topic": "home",
    "image": "/scenes/stairwell.jpg"
  },
  {
    "id": "restaurante",
    "level": "A1",
    "minutes": 8,
    "title": "At the restaurant",
    "titlePt": "No restaurante",
    "topic": "food",
    "image": "/scenes/tasca.jpg"
  },
  {
    "id": "planos",
    "level": "A2",
    "minutes": 10,
    "title": "Making dinner plans",
    "titlePt": "Marcar jantar",
    "topic": "social",
    "register": "tu",
    "image": "/scenes/texting.jpg"
  },
  {
    "id": "marcar-encontro",
    "level": "A2",
    "minutes": 10,
    "title": "Fixing a time over the phone",
    "titlePt": "Marcar um encontro",
    "topic": "social",
    "register": "tu",
    "image": "/scenes/phone-call.jpg"
  },
  {
    "id": "trabalho-chat",
    "level": "A2",
    "minutes": 8,
    "title": "What you do",
    "titlePt": "O trabalho",
    "topic": "work",
    "image": "/scenes/shared-table.jpg"
  },
  {
    "id": "farmacia",
    "level": "A2",
    "minutes": 8,
    "title": "At the chemist",
    "titlePt": "Na farmácia",
    "topic": "health",
    "image": "/scenes/farmacia.jpg"
  },
  {
    "id": "fim-de-semana",
    "level": "A2",
    "minutes": 10,
    "title": "How was the weekend?",
    "titlePt": "O fim de semana",
    "topic": "social",
    "register": "você",
    "image": "/scenes/cafe.jpg"
  },
  {
    "id": "alojamento",
    "level": "A2",
    "minutes": 10,
    "title": "Checking in",
    "titlePt": "Na receção",
    "topic": "travel",
    "image": "/scenes/doorway.jpg"
  },
  {
    "id": "radio-chat",
    "level": "B1",
    "minutes": 10,
    "title": "After the news",
    "titlePt": "Depois das notícias",
    "topic": "leisure",
    "image": "/scenes/kitchen-radio.jpg"
  },
  {
    "id": "livro",
    "level": "B1",
    "minutes": 10,
    "title": "In the bookshop",
    "titlePt": "Na livraria",
    "topic": "shopping",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "habitacao",
    "level": "B2",
    "minutes": 12,
    "title": "Over dinner: the city",
    "titlePt": "À mesa",
    "topic": "social",
    "register": "tu",
    "image": "/scenes/dinner.jpg"
  },
  {
    "id": "saudade-talk",
    "level": "B2",
    "minutes": 10,
    "title": "Missing home, a little less",
    "titlePt": "Saudades",
    "topic": "social",
    "register": "você",
    "image": "/scenes/balcony.jpg"
  },
  {
    "id": "mesa-serio",
    "level": "C1",
    "minutes": 12,
    "title": "The table, in earnest",
    "titlePt": "A mesa, a sério",
    "topic": "social",
    "register": "tu",
    "image": "/scenes/dinner.jpg"
  },
  {
    "id": "almoco-familia",
    "level": "A2",
    "minutes": 10,
    "title": "Family lunch",
    "titlePt": "Almoço em família",
    "topic": "social",
    "register": "você",
    "image": "/scenes/family-lunch.jpg"
  },
  {
    "id": "amigos-da-ines",
    "level": "A2",
    "minutes": 10,
    "title": "Meeting her friends",
    "titlePt": "Conhecer os amigos",
    "topic": "social",
    "register": "tu",
    "image": "/scenes/friends.jpg"
  },
  {
    "id": "cafe-colegas",
    "level": "B1",
    "minutes": 10,
    "title": "Coffee with colleagues",
    "titlePt": "Café com os colegas",
    "topic": "social",
    "register": "você",
    "image": "/scenes/colleagues.jpg"
  },
  {
    "id": "exame-identificacao",
    "level": "A2",
    "minutes": 8,
    "title": "CIPLE oral, part 1: identification",
    "titlePt": "Exame oral: identificação",
    "topic": "home",
    "register": "você",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "exame-simulacao",
    "level": "A2",
    "minutes": 8,
    "title": "CIPLE oral, part 2: a situation",
    "titlePt": "Exame oral: simulação",
    "topic": "health",
    "register": "você",
    "image": "/scenes/centro-saude.jpg"
  },
  {
    "id": "exame-atualidade",
    "level": "A2",
    "minutes": 10,
    "title": "CIPLE oral, part 3: a topic",
    "titlePt": "Exame oral: atualidade",
    "topic": "home",
    "register": "você",
    "image": "/scenes/miradouro.jpg"
  },
  {
    "id": "escrita-mensagem",
    "level": "A2",
    "minutes": 10,
    "title": "Review my message",
    "titlePt": "Revê a minha mensagem",
    "topic": "home",
    "register": "você",
    "image": "/scenes/texting.jpg"
  },
  {
    "id": "mercado",
    "level": "A2",
    "minutes": 10,
    "title": "At the market",
    "titlePt": "No mercado",
    "topic": "shopping",
    "register": "você",
    "image": "/scenes/market.jpg"
  },
  {
    "id": "entrevista",
    "level": "B1",
    "minutes": 10,
    "title": "Job interview",
    "titlePt": "Entrevista de emprego",
    "topic": "work",
    "register": "você",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "escrita-email",
    "level": "B1",
    "minutes": 12,
    "title": "Review my email",
    "titlePt": "Revê o meu e-mail",
    "topic": "work",
    "register": "você",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "reclamacao",
    "level": "B2",
    "minutes": 12,
    "title": "A formal complaint",
    "titlePt": "Reclamação",
    "topic": "work",
    "register": "você",
    "image": "/scenes/padaria.jpg"
  },
  {
    "id": "reuniao",
    "level": "C1",
    "minutes": 12,
    "title": "A formal meeting",
    "titlePt": "Reunião formal",
    "topic": "work",
    "register": "você",
    "image": "/scenes/terrace.jpg"
  },
  {
    "id": "marcar-consulta",
    "level": "A2",
    "minutes": 8,
    "title": "Booking a consulta",
    "titlePt": "Marcar consulta",
    "topic": "health",
    "register": "você",
    "image": "/scenes/centro-saude.jpg"
  },
  {
    "id": "pedir-nif",
    "level": "A2",
    "minutes": 8,
    "title": "Asking for a NIF",
    "titlePt": "Pedir o NIF",
    "topic": "home",
    "register": "você",
    "image": "/scenes/ticket.jpg"
  },
  {
    "id": "negociar",
    "level": "B2",
    "minutes": 12,
    "title": "Plan a weekend together",
    "titlePt": "Planear um fim de semana",
    "topic": "leisure",
    "register": "tu",
    "image": "/scenes/friends.jpg"
  },
  {
    "id": "empadronamento",
    "level": "A2",
    "minutes": 8,
    "title": "Asking for a certificate of residence",
    "titlePt": "O atestado de residência",
    "topic": "home",
    "register": "você",
    "image": "/scenes/doorway.jpg"
  },
  {
    "id": "imt-carta",
    "level": "A2",
    "minutes": 8,
    "title": "Exchanging a driving licence",
    "titlePt": "Trocar a carta de condução",
    "topic": "travel",
    "register": "você",
    "image": "/scenes/street.jpg"
  },
  {
    "id": "irs-declaracao",
    "level": "A2",
    "minutes": 8,
    "title": "The IRS tax return",
    "titlePt": "A declaração de IRS",
    "topic": "work",
    "register": "você",
    "image": "/scenes/ticket.jpg"
  },
  {
    "id": "seguranca-social",
    "level": "A2",
    "minutes": 8,
    "title": "A Segurança Social appointment",
    "titlePt": "Um atendimento na Segurança Social",
    "topic": "home",
    "register": "você",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "exame-b1-identificacao",
    "level": "B1",
    "minutes": 10,
    "title": "DEPLE B1 oral — identification",
    "titlePt": "Exame oral B1 — identificação",
    "topic": "home",
    "register": "você",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "exame-b1-simulacao",
    "level": "B1",
    "minutes": 10,
    "title": "DEPLE B1 oral — role play",
    "titlePt": "Exame oral B1 — simulação",
    "topic": "work",
    "register": "você",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "exame-b1-atualidade",
    "level": "B1",
    "minutes": 10,
    "title": "DEPLE B1 oral — current topic",
    "titlePt": "Exame oral B1 — atualidade",
    "topic": "leisure",
    "register": "você",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "exame-c1-identificacao",
    "level": "C1",
    "minutes": 10,
    "title": "DEPLE C1 oral — identification",
    "titlePt": "Exame oral C1 — identificação",
    "topic": "home",
    "register": "você",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "exame-c1-simulacao",
    "level": "C1",
    "minutes": 10,
    "title": "DEPLE C1 oral — role play",
    "titlePt": "Exame oral C1 — simulação",
    "topic": "work",
    "register": "você",
    "image": "/scenes/office.jpg"
  },
  {
    "id": "exame-c1-atualidade",
    "level": "C1",
    "minutes": 10,
    "title": "DEPLE C1 oral — current topic",
    "titlePt": "Exame oral C1 — atualidade",
    "topic": "leisure",
    "register": "você",
    "image": "/scenes/books.jpg"
  },
  {
    "id": "c1-debate-formal",
    "level": "C1",
    "minutes": 14,
    "title": "A structured debate",
    "titlePt": "O debate estruturado",
    "topic": "leisure",
    "register": "você",
    "image": "/scenes/terrace.jpg"
  },
  {
    "id": "b2-consulta-medica",
    "level": "B2",
    "minutes": 10,
    "title": "At the doctor's surgery",
    "titlePt": "Na consulta",
    "topic": "health",
    "register": "você",
    "image": "/scenes/centro-saude.jpg"
  },
  {
    "id": "b2-reuniao-condominio",
    "level": "B2",
    "minutes": 12,
    "title": "The condominium meeting",
    "titlePt": "A reunião de condomínio",
    "topic": "home",
    "register": "você",
    "image": "/scenes/stairwell.jpg"
  },
  {
    "id": "c2-seminario-filosofico",
    "level": "C2",
    "minutes": 16,
    "title": "The seminar beyond agreement",
    "titlePt": "O seminário filosófico",
    "topic": "leisure",
    "register": "você",
    "image": "/scenes/shared-table.jpg"
  }
];

export const travelScenes: TravelSceneMetadata[] = [
  {
    "id": "scene-cafe",
    "situation": "cafe",
    "level": "A1",
    "minutes": 8,
    "title": "At the café",
    "titlePt": "No café",
    "image": "/scenes/pastelaria.jpg",
    "lessonId": "a1-bica",
    "scenarioId": "pastelaria"
  },
  {
    "id": "scene-restaurant",
    "situation": "restaurant",
    "level": "A1",
    "minutes": 8,
    "title": "At the restaurant",
    "titlePt": "No restaurante",
    "image": "/scenes/tasca.jpg",
    "lessonId": "a1-mesa",
    "scenarioId": "restaurante"
  },
  {
    "id": "scene-transport",
    "situation": "transport",
    "level": "A1",
    "minutes": 8,
    "title": "Buying a ticket",
    "titlePt": "O bilhete",
    "image": "/scenes/ticket.jpg",
    "lessonId": "a1-metro",
    "scenarioId": "bilhete"
  },
  {
    "id": "scene-accommodation",
    "situation": "accommodation",
    "level": "A2",
    "minutes": 10,
    "title": "Checking in",
    "titlePt": "O alojamento",
    "image": "/scenes/doorway.jpg",
    "lessonId": "a2-hotel",
    "scenarioId": "alojamento"
  },
  {
    "id": "scene-chemist",
    "situation": "chemist",
    "level": "A2",
    "minutes": 8,
    "title": "At the chemist",
    "titlePt": "Na farmácia",
    "image": "/scenes/farmacia.jpg",
    "lessonId": "a2-farmacia",
    "scenarioId": "farmacia"
  },
  {
    "id": "scene-directions",
    "situation": "directions",
    "level": "A1",
    "minutes": 8,
    "title": "Asking the way",
    "titlePt": "As direções",
    "image": "/scenes/street.jpg",
    "lessonId": "a1-onde-fica",
    "scenarioId": "direcoes"
  },
  {
    "id": "scene-mercado",
    "situation": "market",
    "level": "A2",
    "minutes": 10,
    "title": "At the market",
    "titlePt": "No mercado",
    "image": "/scenes/market.jpg",
    "lessonId": "a2-compras",
    "scenarioId": "mercado"
  }
];

export const socialScenes: SocialSceneMetadata[] = [
  {
    "id": "social-almoco-familia",
    "level": "A2",
    "minutes": 10,
    "title": "Family lunch",
    "titlePt": "Almoço em família",
    "image": "/scenes/family-lunch.jpg",
    "lessonId": "a1-familia",
    "scenarioId": "almoco-familia"
  },
  {
    "id": "social-amigos-da-ines",
    "level": "A2",
    "minutes": 10,
    "title": "Meeting her friends",
    "titlePt": "Conhecer os amigos",
    "image": "/scenes/friends.jpg",
    "lessonId": "a2-amigos",
    "scenarioId": "amigos-da-ines"
  },
  {
    "id": "social-cafe-colegas",
    "level": "B1",
    "minutes": 10,
    "title": "Coffee with colleagues",
    "titlePt": "Café com os colegas",
    "image": "/scenes/colleagues.jpg",
    "lessonId": "a2-trabalho",
    "scenarioId": "cafe-colegas"
  },
  {
    "id": "social-planos",
    "level": "A2",
    "minutes": 10,
    "title": "Making dinner plans",
    "titlePt": "Marcar jantar",
    "image": "/scenes/texting.jpg",
    "lessonId": "a2-planos",
    "scenarioId": "planos"
  },
  {
    "id": "social-marcar-encontro",
    "level": "A2",
    "minutes": 10,
    "title": "Fixing a time over the phone",
    "titlePt": "Marcar um encontro",
    "image": "/scenes/phone-call.jpg",
    "lessonId": "a1-dias",
    "scenarioId": "marcar-encontro"
  },
  {
    "id": "social-fim-de-semana",
    "level": "A2",
    "minutes": 10,
    "title": "How was the weekend?",
    "titlePt": "O fim de semana",
    "image": "/scenes/cafe.jpg",
    "lessonId": "a2-ontem",
    "scenarioId": "fim-de-semana"
  },
  {
    "id": "social-habitacao",
    "level": "B2",
    "minutes": 12,
    "title": "Over dinner: the city",
    "titlePt": "À mesa",
    "image": "/scenes/dinner.jpg",
    "lessonId": "b2-debate",
    "scenarioId": "habitacao"
  },
  {
    "id": "social-saudade-talk",
    "level": "B2",
    "minutes": 10,
    "title": "Missing home, a little less",
    "titlePt": "Saudades",
    "image": "/scenes/balcony.jpg",
    "lessonId": "b2-saudade",
    "scenarioId": "saudade-talk"
  },
  {
    "id": "social-mesa-serio",
    "level": "C1",
    "minutes": 12,
    "title": "The table, in earnest",
    "titlePt": "A mesa, a sério",
    "image": "/scenes/dinner.jpg",
    "lessonId": "c1-discussao",
    "scenarioId": "mesa-serio"
  }
];

export const serviceScenes: ServiceSceneMetadata[] = [
  {
    "id": "service-marcar-consulta",
    "level": "A2",
    "minutes": 8,
    "title": "Booking a consulta",
    "titlePt": "Marcar consulta",
    "image": "/scenes/centro-saude.jpg",
    "lessonId": "a2-saude",
    "scenarioId": "marcar-consulta"
  },
  {
    "id": "service-pedir-nif",
    "level": "A2",
    "minutes": 8,
    "title": "Asking for a NIF",
    "titlePt": "Pedir o NIF",
    "image": "/scenes/ticket.jpg",
    "lessonId": "a2-papeis",
    "scenarioId": "pedir-nif"
  },
  {
    "id": "service-empadronamento",
    "level": "A2",
    "minutes": 8,
    "title": "A certificate of residence",
    "titlePt": "O atestado de residência",
    "image": "/scenes/doorway.jpg",
    "lessonId": "a2-empadronamento",
    "scenarioId": "empadronamento"
  },
  {
    "id": "service-imt",
    "level": "A2",
    "minutes": 8,
    "title": "Exchanging a driving licence",
    "titlePt": "Trocar a carta de condução",
    "image": "/scenes/street.jpg",
    "lessonId": "a2-imt",
    "scenarioId": "imt-carta"
  },
  {
    "id": "service-irs",
    "level": "A2",
    "minutes": 8,
    "title": "The IRS tax return",
    "titlePt": "A declaração de IRS",
    "image": "/scenes/ticket.jpg",
    "lessonId": "a2-irs",
    "scenarioId": "irs-declaracao"
  },
  {
    "id": "service-seguranca-social",
    "level": "A2",
    "minutes": 8,
    "title": "A Segurança Social appointment",
    "titlePt": "Um atendimento na Segurança Social",
    "image": "/scenes/office.jpg",
    "lessonId": "a2-seguranca-social",
    "scenarioId": "seguranca-social"
  }
];

export const travelPhrases: TravelPhraseMetadata[] = [
  {
    "id": "travel:cafe:uma bica e um pastel de nata se faz favor",
    "level": "A1"
  },
  {
    "id": "travel:cafe:sim quente e uma agua sem gas quanto custa",
    "level": "A1"
  },
  {
    "id": "travel:cafe:para aqui se faz favor",
    "level": "A1"
  },
  {
    "id": "travel:cafe:a conta por favor obrigado",
    "level": "A1"
  },
  {
    "id": "travel:restaurant:boa noite uma mesa para dois se faz favor",
    "level": "A1"
  },
  {
    "id": "travel:restaurant:qual e o prato do dia",
    "level": "A1"
  },
  {
    "id": "travel:restaurant:queria o prato do dia para mim e um vinho da casa",
    "level": "A1"
  },
  {
    "id": "travel:restaurant:sem gas se faz favor o couvert esta incluido",
    "level": "A1"
  },
  {
    "id": "travel:restaurant:a conta se faz favor estava muito bom",
    "level": "A1"
  },
  {
    "id": "travel:transport:bom dia um bilhete de ida e volta para cascais se faz favor",
    "level": "A1"
  },
  {
    "id": "travel:transport:sim quanto custa",
    "level": "A1"
  },
  {
    "id": "travel:transport:a que horas sai o proximo comboio",
    "level": "A1"
  },
  {
    "id": "travel:transport:este comboio vai para cascais",
    "level": "A1"
  },
  {
    "id": "travel:accommodation:boa tarde tenho uma reserva em nome de silva para duas noites",
    "level": "A2"
  },
  {
    "id": "travel:accommodation:sim por favor o pequeno-almoco esta incluido",
    "level": "A2"
  },
  {
    "id": "travel:accommodation:qual e a palavra-passe do wi-fi",
    "level": "A2"
  },
  {
    "id": "travel:accommodation:o ar condicionado nao funciona",
    "level": "A2"
  },
  {
    "id": "travel:chemist:boa tarde doi-me a cabeca e estou constipado",
    "level": "A2"
  },
  {
    "id": "travel:chemist:desde ontem nao tenho febre",
    "level": "A2"
  },
  {
    "id": "travel:chemist:isto e sem receita",
    "level": "A2"
  },
  {
    "id": "travel:chemist:quanto custa",
    "level": "A2"
  },
  {
    "id": "travel:directions:boa noite desculpe onde fica o castelo de sao jorge",
    "level": "A1"
  },
  {
    "id": "travel:directions:e longe",
    "level": "A1"
  },
  {
    "id": "travel:directions:e o eletrico 28",
    "level": "A1"
  },
  {
    "id": "travel:directions:pode repetir se faz favor",
    "level": "A1"
  },
  {
    "id": "travel:directions:muito obrigado",
    "level": "A1"
  },
  {
    "id": "travel:market:queria um quarto de quilo de azeitonas se faz favor",
    "level": "A2"
  },
  {
    "id": "travel:market:chega obrigado quanto custa",
    "level": "A2"
  },
  {
    "id": "travel:market:e demasiado caro faz por dois euros",
    "level": "A2"
  },
  {
    "id": "travel:market:esta bem pode ser aqui tem obrigado",
    "level": "A2"
  },
  {
    "id": "travel:anywhere:tudo bem",
    "level": "A1"
  },
  {
    "id": "travel:anywhere:desculpe pode ajudar",
    "level": "A1"
  },
  {
    "id": "travel:anywhere:onde fica",
    "level": "A1"
  },
  {
    "id": "travel:anywhere:mais devagar se faz favor",
    "level": "A1"
  },
  {
    "id": "travel:anywhere:com licenca",
    "level": "A1"
  },
  {
    "id": "travel:anywhere:nao percebi",
    "level": "A1"
  },
  {
    "id": "travel:anywhere:aceitam cartao",
    "level": "A1"
  },
  {
    "id": "travel:anywhere:onde e a casa de banho",
    "level": "A1"
  }
];
