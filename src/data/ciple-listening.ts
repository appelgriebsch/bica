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
  items: CipleListeningItem[];
};

export const cipleListeningSet: CipleListeningSet = {
  id: "ciple-a2-listening",
  level: "A2",
  practiceLabel: "Prática, não é o exame oficial",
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
