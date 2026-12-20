import type { CefrLevel } from "./types";

/** #256: one listening item of the CIPLE A2 practice set — an announcement
 * or a short dialogue, played twice, then one choice question. */
export type CipleListeningItem = {
  id: string;
  kind: "announcement" | "dialogue";
  title: string;
  titlePt: string;
  /** pt-PT text the device voice reads (twice). */
  text: string;
  translation: string;
  question: { prompt: string; options: string[]; answer: number; explain: string };
};

export type CipleListeningSet = {
  id: string;
  level: CefrLevel;
  practiceLabel: string;
  /** Page title, e.g. "CIPLE A2 listening practice". */
  title: string;
  /** Route of the written set this listening set belongs to. */
  backRoute: string;
  items: CipleListeningItem[];
};

export const cipleListeningSet: CipleListeningSet = {
  id: "ciple-a2-listening",
  level: "A2",
  practiceLabel: "Prática, não é o exame oficial",
  title: "CIPLE A2 listening practice",
  backRoute: "/ciple",
  items: [
    {
      id: "ouvir-estacao",
      kind: "announcement",
      title: "Station announcement",
      titlePt: "Aviso na estação",
      text: "Atenção, passageiros: o comboio para o Porto, com partida prevista para as quinze horas, segue com um atraso de vinte minutos. Pedimos desculpa pelo incómodo.",
      translation:
        "Attention, passengers: the train to Porto, scheduled to leave at three o'clock, is running twenty minutes late. We apologise for the inconvenience.",
      question: {
        prompt: "How late is the train to Porto?",
        options: ["10 minutes", "15 minutes", "20 minutes", "30 minutes"],
        answer: 2,
        explain: "Atraso de vinte minutos.",
      },
    },
    {
      id: "ouvir-farmacia",
      kind: "dialogue",
      title: "At the chemist's",
      titlePt: "Na farmácia",
      text: "Bom dia. Preciso de um medicamento para a dor de cabeça. — De acordo. Toma um comprimido de manhã e outro à noite, depois das refeições.",
      translation:
        "Good morning. I need something for a headache. — All right. Take one tablet in the morning and one at night, after meals.",
      question: {
        prompt: "When should you take the tablet?",
        options: ["Before meals", "After meals", "Only at night", "Every hour"],
        answer: 1,
        explain: "Depois das refeições.",
      },
    },
    {
      id: "ouvir-meteorologia",
      kind: "announcement",
      title: "Weather warning",
      titlePt: "Aviso meteorológico",
      text: "Aviso: esta noite, vento forte nas zonas costeiras do oeste. Recomenda-se cuidado na condução e que se evitem deslocações desnecessárias.",
      translation:
        "Warning: tonight, strong wind on the western coastal areas. Take care when driving and avoid unnecessary trips.",
      question: {
        prompt: "What is recommended tonight?",
        options: ["Go to the beach", "Avoid unnecessary trips", "Drive fast", "Stay at the station"],
        answer: 1,
        explain: "Evitar deslocações desnecessárias.",
      },
    },
    {
      id: "ouvir-cafe",
      kind: "dialogue",
      title: "Ordering at the café",
      titlePt: "No café",
      text: "O que vai ser? — Uma bica e um pastel de nata, por favor. — É para aqui ou para levar? — Para aqui, obrigado.",
      translation:
        "What will it be? — An espresso and a custard tart, please. — For here or to go? — For here, thank you.",
      question: {
        prompt: "For here or to go?",
        options: ["To go", "For here", "Both", "Neither"],
        answer: 1,
        explain: "Para aqui.",
      },
    },
    {
      id: "ouvir-noticia",
      kind: "announcement",
      title: "Short news",
      titlePt: "Notícia curta",
      text: "Notícia: a partir de segunda-feira, o parque da cidade passa a fechar às dez da noite. A medida foi anunciada hoje pela câmara municipal.",
      translation:
        "News: from Monday, the city park closes at ten at night. The measure was announced today by the city council.",
      question: {
        prompt: "When does the park close from Monday?",
        options: ["At 8 p.m.", "At 9 p.m.", "At 10 p.m.", "It stays open"],
        answer: 2,
        explain: "Às dez da noite.",
      },
    },
    {
      id: "ouvir-transito",
      kind: "announcement",
      title: "Traffic notice",
      titlePt: "Aviso de trânsito",
      text: "Informação de trânsito: a Avenida da Liberdade está cortada ao trânsito esta tarde devido a uma manifestação. Utilizem a Segunda Circular, por favor.",
      translation:
        "Traffic information: Avenida da Liberdade is closed to traffic this afternoon due to a demonstration. Please use the Segunda Circular.",
      question: {
        prompt: "Which road should drivers use?",
        options: ["Avenida da Liberdade", "A Segunda Circular", "The tram line", "The metro only"],
        answer: 1,
        explain: "A Segunda Circular.",
      },
    },
  ],
};

/** #279 (ADR 0046): the DEPLE B1 listening practice set — six B1-level
 * announcements and dialogues, each played twice on the device pt-PT voice,
 * with the same reading fallback as the A2 set (#256, ADR 0039). */
export const cipleListeningSetB1: CipleListeningSet = {
  id: "diple-b1-listening",
  level: "B1",
  practiceLabel: "Prática, não é o exame oficial",
  title: "DEPLE B1 listening practice",
  backRoute: "/ciple/b1",
  items: [
    {
      id: "ouvir-b1-estacao",
      kind: "announcement",
      title: "Platform change",
      titlePt: "Mudança de cais",
      text: "Atenção, passageiros: o comboio Alfa Pendular para Faro, com partida às dezassete horas e trinta, sai agora do cais nove em vez do cais quatro. O embarque termina cinco minutos antes da partida. Pedimos desculpa por qualquer inconveniente e agradecemos a vossa compreensão.",
      translation:
        "Attention, passengers: the Alfa Pendular train to Faro, departing at five thirty p.m., now leaves from platform nine instead of platform four. Boarding ends five minutes before departure. We apologise for any inconvenience and thank you for your understanding.",
      question: {
        prompt: "Which platform does the Faro train leave from now?",
        options: ["Platform four", "Platform nine", "Platform seventeen", "The bus station"],
        answer: 1,
        explain: "Cais nove.",
      },
    },
    {
      id: "ouvir-b1-trabalho",
      kind: "dialogue",
      title: "The meeting moved",
      titlePt: "A reunião adiada",
      text: "— Desculpe interromper, a reunião de hoje passa para amanhã às dez? — Sim, o diretor adiou porque há presente de fora. — Perfeito, então até amanhã. — Até amanhã, e traga o relatório do mês passado.",
      translation:
        "— Sorry to interrupt, has today's meeting moved to ten tomorrow? — Yes, the director postponed it because there are visitors from abroad. — Perfect, see you tomorrow then. — See you tomorrow, and bring last month's report.",
      question: {
        prompt: "Why was the meeting postponed?",
        options: ["No agenda", "Visitors from abroad", "The room was busy", "Nobody came"],
        answer: 1,
        explain: "Há presente de fora.",
      },
    },
    {
      id: "ouvir-b1-condominio",
      kind: "announcement",
      title: "Water cut",
      titlePt: "Corte de água",
      text: "Informam-se os moradores que amanhã, das nove às treze horas, não haverá água no prédio devido a obras na canalização. Pedimos que armazenem água suficiente para esse período. A normalidade volta a partir das quinze horas. Lamentamos o transtorno.",
      translation:
        "Residents are informed that tomorrow, from nine a.m. to one p.m., there will be no water in the building due to pipe works. We ask you to store enough water for that period. Normal service resumes from three p.m. We regret the disruption.",
      question: {
        prompt: "Until what time will water be back to normal?",
        options: ["13:00", "14:00", "15:00", "Tomorrow"],
        answer: 2,
        explain: "A partir das quinze horas.",
      },
    },
    {
      id: "ouvir-b1-banco",
      kind: "dialogue",
      title: "Opening an account",
      titlePt: "Abrir conta",
      text: "— Bom dia, queria abrir uma conta à ordem, por favor. — Claro. Precisa do documento de identificação e de um comprovativo de morada. — Já tenho os dois. Quanto tempo demora? — Cerca de uma semana, depois recebe o cartão em casa.",
      translation:
        "— Good morning, I'd like to open a current account, please. — Of course. You need your ID document and proof of address. — I have both. How long does it take? — About a week, then you receive the card at home.",
      question: {
        prompt: "What does the customer need to open the account?",
        options: ["Only a passport", "ID document and proof of address", "A work contract only", "Nothing"],
        answer: 1,
        explain: "Documento de identificação e comprovativo de morada.",
      },
    },
    {
      id: "ouvir-b1-meteorologia",
      kind: "announcement",
      title: "Weekend forecast",
      titlePt: "Previsão para o fim de semana",
      text: "Bom dia. O fim de semana começa com sol em todo o país, mas no domingo à tarde chega uma frente vinda do noroeste, com chuva e vento forte no litoral norte. As temperaturas máximas descem para os dezasseis graus no sábado. Bom fim de semana a todos.",
      translation:
        "Good morning. The weekend starts sunny all over the country, but on Sunday afternoon a front from the northwest arrives, with rain and strong wind on the northern coast. Highs drop to sixteen degrees on Saturday. Have a good weekend, everyone.",
      question: {
        prompt: "What arrives on Sunday afternoon?",
        options: ["Heat wave", "A front with rain and strong wind", "Fog", "Snow"],
        answer: 1,
        explain: "Uma frente vinda do noroeste, com chuva e vento forte.",
      },
    },
    {
      id: "ouvir-b1-cultura",
      kind: "announcement",
      title: "Film festival",
      titlePt: "Festival de cinema",
      text: "O Festival de Cinema de Lisboa começa na próxima quinta-feira no cinema São Jorge. Até domingo há mais de quarenta filmes de dez países. Os bilhetes custam cinco euros e há desconto para estudantes e maiores de sessenta e cinco anos.",
      translation:
        "From next Thursday, the Lisbon Film Festival starts at the São Jorge cinema. Until Sunday there are more than forty films from ten countries. Tickets cost five euros, with discounts for students and over-65s.",
      question: {
        prompt: "Who gets a ticket discount?",
        options: ["Everyone", "Students and over-65s", "Only children", "Only members"],
        answer: 1,
        explain: "Estudantes e maiores de sessenta e cinco anos.",
      },
    },
  ],
};

/** #336 (ADR 0051): the DEPLE C1 listening practice set — six C1-level
 * announcements and dialogues, each played twice on the device pt-PT voice,
 * with the same reading fallback as the A2/B1 sets (#256, ADR 0039). */
export const cipleListeningSetC1: CipleListeningSet = {
  id: "diple-c1-listening",
  level: "C1",
  practiceLabel: "Prática, não é o exame oficial",
  title: "DEPLE C1 listening practice",
  backRoute: "/ciple/c1",
  items: [
    {
      id: "ouvir-c1-economia",
      kind: "announcement",
      title: "Economic briefing",
      titlePt: "Briefing económico",
      text: "Bom dia. Os mercados reagiram hoje com cautela ao anúncio do Banco Central, que manteve as taxas de juro inalteradas, mas sinalizou uma possível descida no próximo trimestre. Os analistas divergem quanto ao impacto no crédito à habitação, com alguns a preverem uma estabilização e outros a anteciparem nova pressão sobre as famílias endividadas.",
      translation:
        "Good morning. Markets reacted cautiously today to the Central Bank's announcement, which kept interest rates unchanged but signalled a possible cut next quarter. Analysts diverge on the impact on mortgage credit, with some predicting stabilisation and others anticipating further pressure on indebted households.",
      question: {
        prompt: "What did the Central Bank signal?",
        options: ["An immediate rate rise", "A possible rate cut next quarter", "No change ever", "The end of mortgage credit"],
        answer: 1,
        explain: "Sinalizou uma possível descida no próximo trimestre.",
      },
    },
    {
      id: "ouvir-c1-entrevista",
      kind: "dialogue",
      title: "A radio interview",
      titlePt: "Uma entrevista na rádio",
      text: "— Professora, o senhor coordena um projeto de literacia digital nas escolas. Que resultados têm observado? — Bem, diria que há uma melhoria significativa na forma como os alunos avaliam fontes, mas ainda persistem dificuldades na distinção entre opinião e facto. — E os professores? — Há maior resistência da parte deles: muitos sentem que a formação é insuficiente.",
      translation:
        "— Professor, you coordinate a digital literacy project in schools. What results have you observed? — Well, I would say there has been significant improvement in how students evaluate sources, but difficulties persist in distinguishing opinion from fact. — And the teachers? — They show greater resistance: many feel the training is insufficient.",
      question: {
        prompt: "What difficulty do students still have?",
        options: ["Using computers", "Distinguishing opinion from fact", "Typing fast", "Finding Wi-Fi"],
        answer: 1,
        explain: "Dificuldades na distinção entre opinião e facto.",
      },
    },
    {
      id: "ouvir-c1-transito",
      kind: "announcement",
      title: "Traffic and transport update",
      titlePt: "Informação de trânsito",
      text: "Informação aos utentes: devido a trabalhos de manutenção na linha de Cascais, os comboios entre o Cais do Sodré e Oeiras estarão suprimidos este fim de semana, sendo assegurado um serviço alternativo de autocarros. A CP recomenda que os passageiros consultem os horários atualizados na aplicação móvel antes de se deslocarem à estação.",
      translation:
        "Information for passengers: due to maintenance work on the Cascais line, trains between Cais do Sodré and Oeiras will be suspended this weekend, with an alternative bus service provided. CP recommends that passengers check updated schedules on the mobile app before travelling to the station.",
      question: {
        prompt: "What should passengers do before going to the station?",
        options: ["Buy tickets in advance", "Check updated schedules on the app", "Bring their own bus", "Call the police"],
        answer: 1,
        explain: "Consultem os horários actualizados na aplicação móvel.",
      },
    },
    {
      id: "ouvir-c1-saude",
      kind: "dialogue",
      title: "At the health centre",
      titlePt: "No centro de saúde",
      text: "— Bom dia, tenho uma consulta marcada para as onze e meia. — Sim, vêamos… está aqui. A doutora está a atrasar-se cerca de vinte minutos devido a uma urgência. Pode esperar na sala ou, se preferir, reagendar para outra data. — Prefiro esperar. Obrigado pela informação.",
      translation:
        "— Good morning, I have an appointment at half past eleven. — Yes, let's see… here it is. The doctor is running about twenty minutes late due to an emergency. You can wait in the room or, if you prefer, reschedule for another date. — I'd rather wait. Thank you for the information.",
      question: {
        prompt: "Why is the doctor running late?",
        options: ["A meeting", "An emergency", "Traffic", "A public holiday"],
        answer: 1,
        explain: "Devido a uma urgência.",
      },
    },
    {
      id: "ouvir-c1-cultura",
      kind: "announcement",
      title: "Cultural programme",
      titlePt: "Programação cultural",
      text: "A Fundação Calouste Gulbenkian apresenta, a partir do próximo mês, um ciclo de conferências dedicado às migrações e à identidade portuguesa contemporânea. As sessões, com entrada gratuita mediante inscrição prévia, decorrerão às quintas-feiras, às dezoito horas, no auditório principal, e contarão com a presença de investigadores de várias universidades europeias.",
      translation:
        "The Calouste Gulbenkian Foundation presents, starting next month, a conference series dedicated to migrations and contemporary Portuguese identity. The sessions, with free entry upon prior registration, will take place on Thursdays at six p.m. in the main auditorium, and will feature researchers from several European universities.",
      question: {
        prompt: "When do the conference sessions take place?",
        options: ["On Mondays at 9 a.m.", "On Thursdays at 6 p.m.", "On Saturdays at noon", "Every day at 8 p.m."],
        answer: 1,
        explain: "Às quintas-feiras, às dezoito horas.",
      },
    },
    {
      id: "ouvir-c1-ambiente",
      kind: "announcement",
      title: "Environmental report",
      titlePt: "Relatório ambiental",
      text: "Um estudo hoje divulgado pela Agência Portuguesa do Ambiente indica que a qualidade do ar nas principais cidades melhorou nos últimos cinco anos, sobretudo devido à renovação da frota de transportes públicos e à expansão das zonas de baixas emissões. Contudo, os níveis de ruído mantêm-se acima do recomendado pela Organização Mundial de Saúde junto às principais vias rodoviárias.",
      translation:
        "A study released today by the Portuguese Environment Agency indicates that air quality in the main cities has improved over the last five years, mainly due to the renewal of the public transport fleet and the expansion of low-emission zones. However, noise levels remain above those recommended by the World Health Organization near main roadways.",
      question: {
        prompt: "What remains above recommended levels?",
        options: ["Air quality", "Noise levels", "Temperature", "Rainfall"],
        answer: 1,
        explain: "Os níveis de ruído mantêm-se acima do recomendado.",
      },
    },
  ],
};
